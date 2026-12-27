const port = process.env.WRITESPHERE_TEST_PORT || '4000';
if (!/^\d{1,5}$/.test(port)) throw new Error('Expected a local test port');
export const origin = 'http://127.0.0.1:' + port;
