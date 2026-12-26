export function createLessonCheckoutHandler(args: {
  stripe: any;
  env: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  now?: () => number;
  cryptoProvider?: any;
}): (request: Request) => Promise<Response>;
