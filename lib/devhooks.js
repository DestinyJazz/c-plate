'use strict';

/**
 * Developer-only switches (screenshot testing, alternate data folder).
 * They are ignored in the packaged app so a release build never runs code from
 * environment variables (security.md #52).
 */
function devOptions(env, isPackaged) {
  if (isPackaged) return { userData: '', snapshot: '', snapshotJs: '' };
  return {
    userData: env.CPLATE_USER_DATA || '',
    snapshot: env.CPLATE_SNAPSHOT || '',
    snapshotJs: env.CPLATE_SNAPSHOT_JS || '',
  };
}

module.exports = { devOptions };
