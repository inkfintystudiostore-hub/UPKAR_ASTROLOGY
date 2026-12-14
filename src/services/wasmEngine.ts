interface JyotishWasmExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  set_now_unix_secs: (secs: number) => void;
  wasm_alloc: (len: number) => number;
  wasm_dealloc: (ptr: number, len: number) => void;
  jyotish_call: (op_id: number, req_ptr: number, req_len: number) => bigint;
}

let wasmPromise: Promise<JyotishWasmExports> | null = null;

async function getWasm(): Promise<JyotishWasmExports> {
  if (!wasmPromise) {
    wasmPromise = (async () => {
      const resp = await fetch("/jyotish.wasm?v=10");
      if (!resp.ok) {
        throw new Error(`Failed to load /jyotish.wasm (${resp.status})`);
      }
      const bytes = await resp.arrayBuffer();
      const { instance } = await WebAssembly.instantiate(bytes, {});
      return instance.exports as unknown as JyotishWasmExports;
    })().catch((err) => {
      wasmPromise = null;
      throw err;
    });
  }
  return wasmPromise;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export async function wasmCall<T>(opId: number, payload: unknown): Promise<T> {
  const wasm = await getWasm();
  wasm.set_now_unix_secs(Math.floor(Date.now() / 1000));

  const reqBytes = encoder.encode(JSON.stringify(payload));
  const reqPtr = wasm.wasm_alloc(reqBytes.length);
  let packed: bigint;
  try {
    new Uint8Array(wasm.memory.buffer, reqPtr, reqBytes.length).set(reqBytes);
    packed = wasm.jyotish_call(opId, reqPtr, reqBytes.length);
  } finally {
    wasm.wasm_dealloc(reqPtr, reqBytes.length);
  }

  const outPtr = Number(packed >> 32n);
  const outLen = Number(packed & 0xffffffffn);
  let text: string;
  try {
    const outBytes = new Uint8Array(wasm.memory.buffer, outPtr, outLen);
    text = decoder.decode(outBytes.slice());
  } finally {
    wasm.wasm_dealloc(outPtr, outLen);
  }

  const parsed = JSON.parse(text) as { ok?: T; error?: string };
  if (parsed.error) {
    throw new Error(parsed.error);
  }
  return parsed.ok as T;
}
