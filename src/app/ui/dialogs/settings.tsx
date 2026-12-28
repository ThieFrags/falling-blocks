/** кнопка и окно настроек */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Action } from '../../../domain/types';
import { keys } from '../../../domain/common/utils';
import { ACTIONS } from '../../../domain/config/keys';
import { suspendGame } from '../../../domain/mechanics/match';
import type { TUNING } from '../../../domain/mechanics/settings';
import { input, settings } from '../../../domain/state/state';
import { $ } from '../../common/dom';
import { Dialog } from '../common/dialog';
import { PixelIcon } from '../common/picture';
import { Slider } from '../common/slider';
import { Tabs } from '../common/tabs';
import { useGameState } from '../hooks/use-game-state';
import { keysOf } from '../key-names';
import { resetKeys, setAudioShift, setMusicVolume, setTuning, toggleMusic, toggleSounds } from '../settings';
import { closeDialog, openDialog, uiState } from '../state';
import { Calibration } from './calibration';

const TABS = [
  ['keys', 'Клавиши'],
  ['sound', 'Звук'],
  ['tuning', 'Точность'],
] as const;

type Tab = (typeof TABS)[number][0];

const milliseconds = (value: number) => `${value} мс`;

export function Settings() {
  const isOpen = useGameState(() => uiState.dialog === 'settings');
  const [tab, setTab] = useState<Tab>('keys'); // вкладка помнится, пока открыта страница

  const open = () => {
    suspendGame();
    openDialog('settings');
  };

  return (
    <>
      {createPortal(
        <button
          className="icon-btn"
          id="open"
          type="button"
          aria-label="Настройки"
          title="Настройки"
          onClick={open}
        >
          <PixelIcon name="gear" />
        </button>,
        $('settingsSlot'),
      )}
      {isOpen && <SettingsDialog tab={tab} onTab={setTab} />}
    </>
  );
}

function SettingsDialog({ tab, onTab }: { tab: Tab; onTab: (tab: Tab) => void }) {
  // закрыли, не дождавшись новой клавиши
  useEffect(
    () => () => {
      input.waitingFor = null;
    },
    [],
  );

  return (
    <Dialog
      id="settings"
      title="Настройки"
      canCancel={() => !input.waitingFor}
      footer={
        <button className="btn primary" id="close" type="button" onClick={closeDialog}>
          Готово
        </button>
      }
    >
      <Tabs id="tabs" label="Разделы настроек" tabs={TABS} current={tab} onSelect={onTab} />
      <section id="tab-keys" role="tabpanel" hidden={tab !== 'keys'}>
        <KeysTab />
      </section>
      <section id="tab-sound" role="tabpanel" hidden={tab !== 'sound'}>
        <SoundTab />
      </section>
      <section id="tab-tuning" role="tabpanel" hidden={tab !== 'tuning'}>
        <TuningTab />
      </section>
    </Dialog>
  );
}

const KeysTab = () => (
  <>
    <p className="note">Нажмите на кнопку, затем на новую клавишу. Esc отменяет.</p>
    <div id="binds">
      {keys(ACTIONS).map(action => (
        <KeyRow key={action} action={action} />
      ))}
    </div>
    <button className="btn small" id="resetKeys" type="button" onClick={resetKeys}>
      Клавиши по умолчанию
    </button>
  </>
);

function KeyRow({ action }: { action: Action }) {
  const isWaiting = useGameState(() => input.waitingFor === action);
  const names = useGameState(() => keysOf(action));
  return (
    <>
      <span>{ACTIONS[action]}</span>
      <button
        id={`key-${action}`}
        type="button"
        className={isWaiting ? 'waiting' : ''}
        onClick={() => {
          input.waitingFor = action;
        }}
      >
        {isWaiting ? 'Нажмите…' : names}
      </button>
    </>
  );
}

function SoundTab() {
  const music = useGameState(() => settings.music);
  const sounds = useGameState(() => settings.sounds);
  const volume = useGameState(() => Math.round(settings.musicVolume * 100));
  const shift = useGameState(() => settings.audioShift);
  return (
    <>
      <Switch id="music" label="Музыка" isOn={music} onToggle={toggleMusic} />
      <Switch id="sfx" label="Звуки ударов и взрывов" isOn={sounds} onToggle={toggleSounds} />
      <Slider
        id="vol"
        label="Громкость музыки"
        value={volume}
        range={[0, 100, 5]}
        format={value => `${value}%`}
        onChange={setMusicVolume}
      />
      <Slider
        id="lat"
        label="Задержка звука в ритм-режиме"
        hint="Звук отстаёт от меток, как бывает с беспроводными наушниками: двигайте вправо."
        value={shift}
        range={[-100, 250, 10]}
        format={milliseconds}
        onChange={setAudioShift}
      />
      <Calibration onFound={setAudioShift} />
    </>
  );
}

interface SwitchProps {
  id: string;
  label: string;
  isOn: boolean;
  onToggle: () => void;
}

const Switch = ({ id, label, isOn, onToggle }: SwitchProps) => (
  <button className="switch" id={id} type="button" role="switch" aria-checked={isOn} onClick={onToggle}>
    <span>{label}</span>
    <b>{isOn ? 'вкл' : 'выкл'}</b>
  </button>
);

const TuningTab = () => (
  <>
    <TuningSlider id="das" hint="Сколько держать стрелку до автоповтора" range={[50, 300, 10]} />
    <TuningSlider id="arr" hint="Интервал повтора, 0 — сразу до стены" range={[0, 100, 5]} />
    <TuningSlider
      id="sdf"
      hint="Во сколько раз ↓ быстрее обычного падения"
      range={[5, 41, 1]}
      format={value => (value > 40 ? '∞' : `×${value}`)}
    />
    <TuningSlider id="dcd" hint="Пауза автоповтора после поворота и новой фигуры" range={[0, 300, 10]} />
  </>
);

interface TuningSliderProps {
  id: (typeof TUNING)[number];
  hint: string;
  range: [number, number, number];
  format?: (value: number) => string;
}

function TuningSlider({ id, format = milliseconds, ...rest }: TuningSliderProps) {
  const value = useGameState(() => settings[id]);
  return (
    <Slider
      id={id}
      label={id.toUpperCase()}
      value={value}
      format={format}
      onChange={next => setTuning(id, next)}
      {...rest}
    />
  );
}
