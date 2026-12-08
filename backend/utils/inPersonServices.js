// Only in-person consultations are offered, so remote / home-visit services are hidden
const REMOTE_SERVICE_PATTERN = /video|voice|audio|home[\s-]*visit|tele[\s-]*(consult|medicine|health)|online[\s-]*consult/i;

const isInPersonService = (name) => !REMOTE_SERVICE_PATTERN.test(String(name || ''));

module.exports = { isInPersonService };
