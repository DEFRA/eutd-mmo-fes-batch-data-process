// The code under test uses local-time moment helpers and production runs in UTC,
// so pin the test timezone to keep results identical on any developer machine.
module.exports = async () => {
  process.env.TZ = 'UTC';
};
