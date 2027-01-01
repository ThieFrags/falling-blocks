/** ограничитель в звуковом потоке браузера; отдельный файл, подключает его limit-output */
import { createLimiter } from './limiter';

// в звуковом потоке свои глобальные имена, в типах DOM их нет
declare const sampleRate: number;
declare const registerProcessor: (name: string, processor: unknown) => void;
declare const AudioWorkletProcessor: new () => object;

class LimiterProcessor extends AudioWorkletProcessor {
  limit = createLimiter(sampleRate);
  silence = new Float32Array(0);

  process([input]: Float32Array[][], [output]: Float32Array[][]) {
    const [out] = output;
    if (this.silence.length !== out.length) this.silence = new Float32Array(out.length);
    this.limit(input[0] ?? this.silence, out); // ничего не играет: входа нет, но хвост ещё надо отдать
    return true;
  }
}

registerProcessor('limiter', LimiterProcessor);
