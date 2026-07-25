import { KhronosTextureContainer2 } from "@babylonjs/core";
import * as KTX2DecoderModule from "@babylonjs/ktx2decoder";
import mscWasmUrl from "@babylonjs/ktx2decoder/wasm/msc_basis_transcoder.wasm?url";

let configured = false;

export const configureKtx2Support = (): void => {
  if (configured) return;
  configured = true;
  (
    globalThis as typeof globalThis & {
      KTX2DECODER?: typeof KTX2DecoderModule;
    }
  ).KTX2DECODER = KTX2DecoderModule;
  KhronosTextureContainer2.DefaultNumWorkers = 0;
  KhronosTextureContainer2.URLConfig.wasmMSCTranscoder = mscWasmUrl;
};
