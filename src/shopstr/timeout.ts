export type PromiseWithTimeoutCallback<T> = (
  resolve: (val: T) => void,
  reject: (err: Error) => void,
  abortSignal: AbortSignal
) => unknown;

export async function newPromiseWithTimeout<T>(
  callback: PromiseWithTimeoutCallback<T>,
  { timeout = 60000 }: { timeout?: number } = {}
): Promise<T> {
  return await new Promise<T>((resolve, reject) => {
    const abortController = new AbortController();
    const abortSignal = abortController.signal;

    const timeoutId = setTimeout(() => {
      abortController.abort();
      reject(new Error("Timeout"));
    }, timeout);

    function wrap<X>(f: (val: X) => void): (val: X) => void {
      return (val: X) => {
        clearTimeout(timeoutId);
        f(val);
      };
    }

    const maybePromise = callback(wrap(resolve), wrap(reject), abortSignal);
    if (maybePromise instanceof Promise) {
      maybePromise.catch((error) => wrap(reject)(error));
    }
  });
}
