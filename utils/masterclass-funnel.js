const fs = require('fs');
const path = require('path');

const LATEST_MASTERCLASS_PATH = path.join(__dirname, '..', 'data', 'latest-masterclass.json');

/**
 * Load metadata for the latest published long-form Masterclass video, if available.
 */
function getLatestMasterclassInfo(filePath = LATEST_MASTERCLASS_PATH) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (parsed && parsed.url && /^https?:\/\//i.test(parsed.url)) {
      return parsed;
    }
    return null;
  } catch (_err) {
    return null;
  }
}

/**
 * Persist metadata for the latest published long-form Masterclass video.
 */
function saveLatestMasterclassInfo(info, filePath = LATEST_MASTERCLASS_PATH) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify({
    videoId: info.videoId || null,
    url: info.url || null,
    title: info.title || null,
    shortTopic: info.shortTopic || null,
    publishedAt: info.publishedAt || new Date().toISOString()
  }, null, 2) + '\n', 'utf8');
  return filePath;
}

module.exports = {
  LATEST_MASTERCLASS_PATH,
  getLatestMasterclassInfo,
  saveLatestMasterclassInfo
};
