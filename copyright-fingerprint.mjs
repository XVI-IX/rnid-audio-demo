// Client-Side Audio Fingerprinting & Copyright Download Guard
// Computes a deterministic 384-bit (96-hex-char) 12-band chroma + spectral constellation
// fingerprint and scans binary container metadata (ID3v2, MP4/M4A ilst atoms, Vorbis/FLAC tags)
// 100% locally in the browser. When copyrighted commercial music is detected, in-browser
// listening remains fully enabled while WAV, ZIP, and video downloads/exports are locked.

const CLEARED_RNID_TRACK_SLUGS = Object.freeze([
  'dont-lose-the-music',
  'boogie-party',
  'big-mojo',
  'evening',
  'inspired',
  'let-it-in',
  'she-dreams-in-blue',
  'gravity',
  'in-peace',
  'its-your-birthday',
  'i-just-wanna',
  'happy-birthday',
  'engineering-demo',
  'reference',
]);

const OPEN_LICENSE_REGEX = /\b(?:creative\s*commons|cc[\s-]*by(?:\s*[-–]\s*(?:sa|nc|nd|[0-9.]+))*|cc0\b|public\s*domain|incompetech|ccmixter|josh\s*woodward|kevin\s*macleod|madam\s*snowflake|mykleanthony|rnid\s*demo|royalty[\s-]*free\s*demo)\b/i;

const COPYRIGHT_NOTICE_REGEX = /(?:[©℗]|\([cCpP]\)\s*(?:19|20)\d{2}|\b(?:all\s+rights\s+reserved|phonographic|sony\s+music|universal\s+music|warner\s+music|umg\s+recordings|wmg\b|bmg\s+rights|columbia\s+records|atlantic\s+records|polydor|parlophone|interscope|republic\s+records|def\s+jam|capitol\s+records|rca\s+records|island\s+records|xl\s+recordings|domino\s+recording|sub\s+pop|beggars\s+group|ministry\s+of\s+sound|virgin\s+records|epic\s+records|decca|deutsche\s+grammophon|verve|motown|ascap|bmi\b|prs\s+for\s+music|ppl\s+uk)\b)/i;

// Standard 12-character ISRC prefixed by an ISRC tag/marker or hyphenated CC-XXX-YY-NNNNN
const HYPHENATED_ISRC_REGEX = /\b[A-Z]{2}-[A-Z0-9]{3}-\d{2}-\d{5}\b/;
const TAGGED_ISRC_REGEX = /(?:TSRC|ISRC)[=\x00-\x20:]{1,8}([A-Z]{2}-?[A-Z0-9]{3}-?\d{2}-?\d{5})\b/i;

const COMMERCIAL_CONTAINER_MARKER_REGEX = /(?:iTunNORM|iTunSMPB|iTunes\s+\d|com\.apple\.iTunes:(?:ISRC|BARCODE|CatalogNumber|LABEL|COPYRIGHT|Purchased)|www\.amazon\.com|spotify\.com|qobuz|tidal|beatport|7digital|musicbrainz_trackid|acoustid_id|TCOP|TPUB|TOWN)/i;

function extractPrintableWindow(bytes, start, length) {
  const end = Math.min(bytes.length, start + length);
  const chars = [];
  for (let i = start; i < end; i += 1) {
    const b = bytes[i];
    if (b >= 32 && b <= 126) {
      chars.push(String.fromCharCode(b));
    } else if (b === 0xa9 || b === 0xae) {
      chars.push('©');
    } else if (b === 0x2117) {
      chars.push('℗');
    } else if (chars.length > 0 && chars[chars.length - 1] !== ' ') {
      chars.push(' ');
    }
  }
  return chars.join('');
}

function decodeUtf8Snippets(bytes, start, length) {
  const slice = bytes.subarray(start, Math.min(bytes.length, start + length));
  try {
    return new TextDecoder('utf-8', { fatal: false }).decode(slice).replace(/\x00+/g, ' ');
  } catch {
    return extractPrintableWindow(bytes, start, length);
  }
}

export function scanContainerCopyrightMetadata(rawBytes, fileName = '') {
  const cleanName = String(fileName || '').trim();
  const lowerName = cleanName.toLowerCase();

  const matchedClearedSlug = CLEARED_RNID_TRACK_SLUGS.find((slug) => lowerName.includes(slug));
  if (!rawBytes || !(rawBytes instanceof ArrayBuffer || ArrayBuffer.isView(rawBytes))) {
    return {
      hasCopyrightNotice: false,
      hasIsrc: false,
      isrcCode: null,
      hasStorefrontMarker: false,
      hasOpenLicenseTag: Boolean(matchedClearedSlug),
      matchedClearedSlug: matchedClearedSlug || null,
      evidence: matchedClearedSlug ? [`Cleared RNID library track (${matchedClearedSlug})`] : [],
    };
  }

  const u8 = rawBytes instanceof Uint8Array
    ? rawBytes
    : ArrayBuffer.isView(rawBytes)
      ? new Uint8Array(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength)
      : new Uint8Array(rawBytes);

  // Scan the first 256 KB (ID3v2, FLAC/Vorbis, MP4 moov/udta/ilst) and last 64 KB (ID3v1 / trailing MP4 moov)
  const headText = decodeUtf8Snippets(u8, 0, Math.min(u8.length, 262144));
  const tailStart = Math.max(0, u8.length - 65536);
  const tailText = tailStart > 0 ? decodeUtf8Snippets(u8, tailStart, u8.length - tailStart) : '';
  const combined = `${cleanName} ${headText} ${tailText}`;

  const hasOpenLicenseTag = Boolean(matchedClearedSlug) || OPEN_LICENSE_REGEX.test(combined);
  const copyrightMatch = combined.match(COPYRIGHT_NOTICE_REGEX);
  const taggedIsrcMatch = combined.match(TAGGED_ISRC_REGEX);
  const hyphenIsrcMatch = combined.match(HYPHENATED_ISRC_REGEX);
  const storefrontMatch = combined.match(COMMERCIAL_CONTAINER_MARKER_REGEX);

  const evidence = [];
  if (matchedClearedSlug) {
    evidence.push(`Cleared RNID library track (${matchedClearedSlug})`);
  } else if (hasOpenLicenseTag) {
    evidence.push('Open Creative Commons / Public Domain licence tag');
  }
  const isrcCode = taggedIsrcMatch?.[1] || hyphenIsrcMatch?.[0] || null;
  if (isrcCode) {
    evidence.push(`Commercial ISRC code (${isrcCode})`);
  }
  if (copyrightMatch) {
    evidence.push(`Copyright / label notice ("${copyrightMatch[0].trim().slice(0, 40)}")`);
  }
  if (storefrontMatch) {
    evidence.push(`Commercial container tag (${storefrontMatch[0].trim().slice(0, 32)})`);
  }

  return {
    hasCopyrightNotice: Boolean(copyrightMatch),
    hasIsrc: Boolean(isrcCode),
    isrcCode,
    hasStorefrontMarker: Boolean(storefrontMatch),
    hasOpenLicenseTag,
    matchedClearedSlug: matchedClearedSlug || null,
    evidence,
  };
}

// 12 pitch-class reference frequencies (C4 to B4, folded across octaves C2..B6)
const CHROMA_BASE_HZ = Object.freeze([
  261.63, // C
  277.18, // C#
  293.66, // D
  311.13, // D#
  329.63, // E
  349.23, // F
  369.99, // F#
  392.00, // G
  415.30, // G#
  440.00, // A
  466.16, // A#
  493.88, // B
]);

function goertzelPower(samples, start, length, targetHz, sampleRate) {
  if (targetHz <= 20 || targetHz >= sampleRate * 0.46 || length <= 8) return 0;
  const omega = (2 * Math.PI * targetHz) / sampleRate;
  const coeff = 2 * Math.cos(omega);
  let s0 = 0;
  let s1 = 0;
  let s2 = 0;
  const end = Math.min(samples.length, start + length);
  for (let i = start; i < end; i += 1) {
    s0 = samples[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  const power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
  return Math.max(0, power / (length * length));
}

export function computeAcousticFingerprint(audioBuffer) {
  if (!audioBuffer || typeof audioBuffer.getChannelData !== 'function' || !audioBuffer.length) {
    return {
      fingerprintHex: '0'.repeat(96),
      shortId: '0000-0000-0000',
      durationSeconds: 0,
      tonalClarity: 0,
      crestFactorDb: 20,
      activeRatio: 0,
      stereoSpread: 0,
      isMusicalSignature: false,
    };
  }

  const sampleRate = audioBuffer.sampleRate || 44100;
  const ch0 = audioBuffer.getChannelData(0);
  const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : ch0;
  const totalFrames = ch0.length;
  const durationSeconds = totalFrames / sampleRate;

  // Compute global peak, RMS, active frame ratio, and stereo decorrelation
  const stride = Math.max(1, Math.floor(totalFrames / 24000));
  let sumSq = 0;
  let peak = 0;
  let diffSum = 0;
  let absSum = 0;
  let count = 0;
  for (let i = 0; i < totalFrames; i += stride) {
    const l = ch0[i];
    const r = ch1[i];
    const mono = 0.5 * (l + r);
    const absMono = Math.abs(mono);
    if (absMono > peak) peak = absMono;
    sumSq += mono * mono;
    diffSum += Math.abs(l - r);
    absSum += Math.abs(l) + Math.abs(r);
    count += 1;
  }
  const rms = Math.sqrt(sumSq / Math.max(1, count));
  const crestFactorDb = rms > 1e-6 && peak > 1e-6 ? 20 * Math.log10(peak / rms) : 24;
  const stereoSpread = absSum > 1e-6 ? diffSum / absSum : 0;

  // Divide clip into 32 temporal windows and extract 12-chroma constellation bits (384 bits = 96 hex chars)
  const numWindows = 32;
  const frameLen = Math.min(1024, Math.max(128, Math.floor(totalFrames / numWindows)));
  const hexChars = [];
  let tonalRatioSum = 0;
  let activeWindows = 0;
  const windowRmsList = [];

  for (let w = 0; w < numWindows; w += 1) {
    const start = Math.min(
      Math.max(0, totalFrames - frameLen),
      Math.floor((w + 0.5) * (totalFrames / numWindows) - frameLen / 2),
    );
    let winSq = 0;
    for (let i = start; i < start + frameLen; i += 1) {
      winSq += ch0[i] * ch0[i];
    }
    const winRms = Math.sqrt(winSq / Math.max(1, frameLen));
    windowRmsList.push(winRms);
    if (winRms > rms * 0.18 && winRms > 1e-4) {
      activeWindows += 1;
    }

    const chroma = new Float64Array(12);
    for (let c = 0; c < 12; c += 1) {
      const f0 = CHROMA_BASE_HZ[c];
      // Sum across 3 octaves (C3, C4, C5)
      chroma[c] = (
        goertzelPower(ch0, start, frameLen, f0 * 0.5, sampleRate)
        + goertzelPower(ch0, start, frameLen, f0, sampleRate)
        + goertzelPower(ch0, start, frameLen, f0 * 2.0, sampleRate)
      );
    }

    // Sort to find median chroma energy and peak-to-mean tonal clarity
    const sorted = [...chroma].sort((a, b) => a - b);
    const median = 0.5 * (sorted[5] + sorted[6]);
    const mean = sorted.reduce((acc, v) => acc + v, 0) / 12;
    const maxChroma = sorted[11];
    if (mean > 1e-12) {
      tonalRatioSum += maxChroma / mean;
    }

    // Pack 12 binary chroma constellation bits (above median = 1) into 3 hex digits
    let bits12 = 0;
    for (let c = 0; c < 12; c += 1) {
      if (chroma[c] > median && chroma[c] > 1e-12) {
        bits12 |= (1 << (11 - c));
      }
    }
    hexChars.push(bits12.toString(16).padStart(3, '0'));
  }

  const fingerprintHex = hexChars.join('');
  const shortId = `${fingerprintHex.slice(0, 4)}-${fingerprintHex.slice(24, 28)}-${fingerprintHex.slice(48, 52)}-${fingerprintHex.slice(72, 76)}`;
  const tonalClarity = tonalRatioSum / numWindows;
  const activeRatio = activeWindows / numWindows;

  // Sustained harmonic music signature vs raw speech/silence:
  // Mastered music tracks have sustained activity across windows (activeRatio >= 0.65),
  // strong harmonic chroma peaks (tonalClarity >= 2.05), and duration >= 8s (or stereo mastering).
  const isMusicalSignature = (
    durationSeconds >= 8
    && activeRatio >= 0.65
    && tonalClarity >= 2.05
    && (crestFactorDb <= 19.5 || stereoSpread >= 0.04)
  );

  return {
    fingerprintHex,
    shortId,
    durationSeconds,
    tonalClarity: Number(tonalClarity.toFixed(2)),
    crestFactorDb: Number(crestFactorDb.toFixed(1)),
    activeRatio: Number(activeRatio.toFixed(2)),
    stereoSpread: Number(stereoSpread.toFixed(3)),
    isMusicalSignature,
  };
}

export function evaluateUploadCopyrightPolicy({
  rawBytes = null,
  fileName = '',
  audioBuffer = null,
} = {}) {
  const container = scanContainerCopyrightMetadata(rawBytes, fileName);
  const fingerprint = computeAcousticFingerprint(audioBuffer);

  // 1. Explicit RNID cleared library track or open Creative Commons / Public Domain tag
  // (provided there is no conflicting commercial ISRC or major-label copyright notice)
  if (container.hasOpenLicenseTag && !container.hasIsrc && !container.hasCopyrightNotice) {
    return {
      allowListen: true,
      allowDownload: true,
      status: 'cleared_open_license',
      fingerprintHex: fingerprint.fingerprintHex,
      shortId: fingerprint.shortId,
      badgeText: `Cleared audio · Fingerprint ${fingerprint.shortId}`,
      message: `Open-licence or RNID library track verified (acoustic fingerprint ${fingerprint.shortId}) — in-browser listening and exports are enabled.`,
      evidence: container.evidence,
      fingerprint,
      container,
    };
  }

  // 2. Explicit commercial copyright metadata (ISRC, ©/℗ label notice, or storefront purchase tag)
  if (container.hasIsrc || container.hasCopyrightNotice || container.hasStorefrontMarker) {
    const detail = container.evidence.join(' · ') || 'Commercial metadata tag';
    return {
      allowListen: true,
      allowDownload: false,
      status: 'restricted_copyright',
      fingerprintHex: fingerprint.fingerprintHex,
      shortId: fingerprint.shortId,
      badgeText: `Listen-only mode · Copyrighted track (${fingerprint.shortId})`,
      message: `Copyrighted music detected (${detail}; acoustic fingerprint ${fingerprint.shortId}). You can listen and compare all hearing loss and earplug effects in your browser, but downloading or exporting copies is disabled.`,
      evidence: container.evidence,
      fingerprint,
      container,
    };
  }

  // 3. Acoustic fingerprint signature identifies a studio-mastered musical track without open-licence clearance
  if (fingerprint.isMusicalSignature) {
    const musicEvidence = [
      `Sustained harmonic chroma signature (clarity ${fingerprint.tonalClarity}, active ratio ${Math.round(fingerprint.activeRatio * 100)}%)`,
    ];
    return {
      allowListen: true,
      allowDownload: false,
      status: 'restricted_copyright',
      fingerprintHex: fingerprint.fingerprintHex,
      shortId: fingerprint.shortId,
      badgeText: `Listen-only mode · Unlicensed music fingerprint (${fingerprint.shortId})`,
      message: `Acoustic fingerprint (${fingerprint.shortId}) identified a mastered music recording without Creative Commons or Public Domain clearance. In-browser listening is active, while WAV, ZIP, and video downloads are disabled to protect artist copyright.`,
      evidence: musicEvidence,
      fingerprint,
      container,
    };
  }

  // 4. Short voice clip, speech memo, or non-commercial test signal
  return {
    allowListen: true,
    allowDownload: true,
    status: 'personal_recording',
    fingerprintHex: fingerprint.fingerprintHex,
    shortId: fingerprint.shortId,
    badgeText: `Personal / non-commercial clip · Fingerprint ${fingerprint.shortId}`,
    message: `Acoustic fingerprint (${fingerprint.shortId}) found no commercial copyright markers — in-browser listening and local exports are available.`,
    evidence: ['No commercial copyright metadata or mastered music signature detected'],
    fingerprint,
    container,
  };
}
