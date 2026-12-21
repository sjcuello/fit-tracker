// SPDX-License-Identifier: AGPL-3.0-or-later
// Stress calibration math, ported from Gadgetbridge `HuaweiStressHRVCalculation.java` and
// `HuaweiStressScoreCalculation.java` @ b7bbf2c3b. See ./index.ts for attribution.
//
// Java does this in 32-bit floats, so every float store and float-only operation goes through
// `f` (Math.fround) and float arrays are Float32Array. Mixed float/double expressions in Java
// are evaluated in double, as here. Integer division and narrowing casts are reproduced too.

const f = Math.fround;

/** Java `(int)` cast of a float/double: truncates, NaN becomes 0 (inputs never reach int overflow). */
const toInt = (x: number): number => (Number.isNaN(x) ? 0 : Math.trunc(x));

const F_0_04 = f(0.04);
const F_0_15 = f(0.15);
const F_0_4 = f(0.4);

function removeOutliers(rri: Int32Array, outliers: Uint8Array): number {
  let dataSum = 0;
  let outlierCount = 0;
  for (let i = 0; i < rri.length; i++) {
    if (rri[i]! <= 400 || rri[i]! >= 1400) {
      outliers[i] = 1;
      outlierCount++;
    } else {
      dataSum += rri[i]!;
    }
  }
  if (rri.length === outlierCount) return -1;
  let firstNotOutlierIndex = -1;
  const averageValue = f(dataSum / (rri.length - outlierCount));
  for (let i = 0; i < rri.length; i++) {
    if (outliers[i] !== 0) continue;
    const current = rri[i]!;
    if (current <= averageValue * 1.2 && current >= averageValue * 0.8) {
      if (firstNotOutlierIndex < 0) firstNotOutlierIndex = i;
    } else {
      outliers[i] = 1;
    }
  }
  if (firstNotOutlierIndex < 0) return -1;
  let prevValue = rri[firstNotOutlierIndex]!;
  for (let i = firstNotOutlierIndex + 1; i < rri.length; i++) {
    if (outliers[i] !== 0) continue;
    const current = rri[i]!;
    if (current <= prevValue * 0.8 || current >= prevValue * 1.2) outliers[i] = 1;
    prevValue = current;
  }
  return firstNotOutlierIndex;
}

interface TimeDomain {
  medianNNICount: number;
  sdHR: number;
  rangeNNI: number;
  rmsSD: number;
  medianNNI: number;
  normVar: number;
}

function timeDomain(rri: Int32Array, first: number, outliers: Uint8Array): TimeDomain | undefined {
  let rriMax = rri[first]!;
  let rriMin = rri[first]!;
  let rriCount = 0;
  let rriDiffSum = 0;
  let rriDiffSqrtSum = 0;
  let rriSum = 0;
  let hrSum = 0;
  let previousValue = 0;
  let isFirstValue = true;
  for (let i = 0; i < rri.length; i++) {
    const v = rri[i]!;
    if (outliers[i] !== 0 || v === 0) continue;
    rriSum += v;
    hrSum = f(hrSum + f(60000 / v));
    rriMax = Math.max(v, rriMax);
    rriMin = Math.min(v, rriMin);
    if (!isFirstValue) {
      rriCount++;
      const diff = v - previousValue;
      rriDiffSum += diff;
      rriDiffSqrtSum = (rriDiffSqrtSum + Math.imul(diff, diff)) | 0;
    }
    previousValue = v;
    isFirstValue = false;
  }
  if (rriCount === 0) return undefined;
  const count = (rriCount + 1) << 16 >> 16; // (short)
  const meanHR = f(hrSum / count);

  const rriMinBy20 = Math.trunc(rriMin / 20) * 20;
  const rriMaxBy20 = Math.trunc(rriMax / 20) * 20;
  const categoriesNumber = Math.trunc((rriMaxBy20 - rriMinBy20) / 20) + 1;
  if (categoriesNumber >= 50) return undefined;

  const categoriesBy20 = new Int32Array(categoriesNumber + 1);
  const categoriesCount = new Int8Array(categoriesNumber + 1);
  for (let i = 0; i <= categoriesNumber; i++) categoriesBy20[i] = rriMinBy20 + i * 20;

  let hrDiffSqrtSum = 0;
  let rrDiffSqrtSum = 0;
  const avrRR = f(rriSum / count);
  for (let i = 0; i < rri.length; i++) {
    const v = rri[i]!;
    if (outliers[i] !== 0 || v === 0) continue;
    const rrDiff = f(v - avrRR);
    rrDiffSqrtSum = f(rrDiffSqrtSum + f(rrDiff * rrDiff));
    const hrDiff = 60000 / v - meanHR; // double in Java
    hrDiffSqrtSum = f(hrDiffSqrtSum + f(hrDiff * hrDiff));
    for (let j = 0; j < categoriesNumber; j++) {
      if (categoriesBy20[j]! <= v && v < categoriesBy20[j]! + 20) {
        categoriesCount[j]!++; // Int8Array wraps like Java byte
        break;
      }
    }
  }
  const sdHR = f(Math.sqrt(f(hrDiffSqrtSum / (rriCount + 1))));
  const rmsSD = f(Math.sqrt(f(f(rriDiffSqrtSum) / rriCount)));

  const avgDiffSqrt = f(f(Math.imul(rriDiffSum, rriDiffSum)) / rriCount);
  const varSum = f(Math.sqrt(f(f(f(rriDiffSqrtSum) - avgDiffSqrt) / rriCount)) / f(1.4142135));
  const varDiff = f(f(f(rrDiffSqrtSum / rriCount) * 2) - f(varSum * varSum));
  const sqrtVarDiff = f(Math.sqrt(varDiff));
  if (sqrtVarDiff === 0) return undefined;
  const normVar = f(varSum / sqrtVarDiff);

  let sectionSum = 0;
  let sectionCount = 0;
  let maxValue = 0;
  for (let i = 0; i < categoriesNumber; i++) {
    const c = categoriesCount[i]!;
    if (c === 0) continue;
    if (c > maxValue) {
      maxValue = c;
      sectionCount = 1;
      sectionSum = i;
      continue;
    }
    if (c === maxValue) {
      sectionCount++;
      sectionSum += i;
    }
  }
  if (sectionCount === 0) return undefined;
  const meanCategoriesIndex = toInt(f(sectionSum / sectionCount) + 0.5);
  return {
    medianNNICount: categoriesCount[meanCategoriesIndex]!,
    sdHR,
    rangeNNI: (rriMaxBy20 - rriMinBy20) << 16 >> 16,
    rmsSD,
    medianNNI: categoriesBy20[meanCategoriesIndex]! << 16 >> 16,
    normVar,
  };
}

function interpolate(
  rri: Int32Array,
  cumulative: Int32Array,
  baseValue: number,
  resample: Float32Array,
  maxSamples: number,
  outliers: Uint8Array,
): number {
  let targetValue = 0;
  let previousCumulative = 0;
  let lastRri = 0;
  let currIdx = 0;
  let resampleIdx = 0;
  const point = (v: number, current: number): number =>
    f(lastRri + f(f(f(v - lastRri) / f(current - previousCumulative)) * f(targetValue - previousCumulative)));
  for (let i = 0; i < rri.length; i++) {
    if (outliers[i] !== 0) continue;
    if (resampleIdx > 129) return 0;
    const v = rri[i]!;
    if (currIdx === 0) {
      resample[resampleIdx++] = v;
      targetValue = f(baseValue + 0.5);
      previousCumulative = baseValue;
      lastRri = v;
      currIdx = 1;
      continue;
    }
    const currentCumulative = f(cumulative[i]! / 1000);
    const cumulativeDelta = f(currentCumulative - targetValue);
    if (cumulativeDelta >= -0.0001) {
      if (currentCumulative === previousCumulative) return 0;
      resample[resampleIdx++] = point(v, currentCumulative);
      currIdx++;
      if (currIdx === maxSamples) break;
      targetValue = f(baseValue + f(currIdx * 0.5));
      for (let j = currIdx; j < maxSamples; j++) {
        if (currentCumulative === previousCumulative || f(currentCumulative - targetValue) < -0.0001) break;
        if (resampleIdx > 129) return 0;
        resample[resampleIdx++] = point(v, currentCumulative);
        currIdx++;
        if (currIdx === maxSamples) break;
        targetValue = f(baseValue + f(currIdx * 0.5));
      }
      lastRri = v;
      previousCumulative = currentCumulative;
      if (currIdx === maxSamples) break;
    } else if (cumulativeDelta < -0.0001) {
      lastRri = v;
      previousCumulative = currentCumulative;
    }
  }
  return resampleIdx;
}

function hanningWindow(resample: Float32Array, maxLimit: number, length: number): boolean {
  if (length >= maxLimit || length === 0 || maxLimit <= 128) return false;
  const halfLength = Math.trunc(length / 2);
  if (halfLength >= maxLimit) return false;
  const isLengthEven = length % 2 === 0;
  const windowAt = (n: number): number => (1.0 - Math.cos(((n + 1) * 2.0 * Math.PI) / (length + 1))) * 0.5;

  if ((length > 255 && isLengthEven) || (length > 256 && !isLengthEven)) {
    for (let n = 0; n < 128; n++) resample[n] = f(resample[n]! * f(windowAt(n)));
    return true;
  }
  let n2 = length - 1;
  for (let n = 0; n < halfLength; n++) {
    const window = f(windowAt(n));
    resample[n] = f(resample[n]! * window);
    if (n2 < 0) return true;
    if (length < 129 || length - 128 <= n) resample[n2] = f(resample[n2]! * window);
    n2--;
  }
  if (isLengthEven) return true;
  const midIndex = Math.trunc((length + 1) / 2) - 1;
  if (midIndex >= 0 && midIndex < maxLimit) {
    const angle = ((midIndex + 1) * 2.0 * Math.PI) / (length + 1);
    resample[midIndex] = resample[midIndex]! * (1.0 - Math.cos(angle)) * 0.5; // double, rounded on store
    return true;
  }
  return false;
}

function prepareFrequencyDomain(
  first: number,
  rri: Int32Array,
  cumulative: Int32Array,
  resample: Float32Array,
  outliers: Uint8Array,
): number {
  const baseSumValue = first > 0 ? cumulative[first]! : cumulative[0]!;
  const timeSpan = (cumulative[cumulative.length - 1]! - baseSumValue) / 1000.0;
  const size = interpolate(rri, cumulative, f(baseSumValue / 1000.0), resample, toInt(timeSpan * 2) + 1, outliers);
  if (size === 0 || size >= resample.length) return 0;

  // Linear detrending.
  let sumValues = 0;
  let sumSqrtIdx = 0;
  let sumIdx = 0;
  let sumIdxValues = 0;
  for (let i = 0; i < size; i++) {
    sumIdx += i;
    sumSqrtIdx += i * i;
    sumValues = f(sumValues + resample[i]!);
    sumIdxValues = f(sumIdxValues + f(i * resample[i]!));
  }
  const meanIndex = f(sumIdx / size);
  const varianceTerm = f(sumSqrtIdx - f(f(size * meanIndex) * meanIndex));
  if (varianceTerm === 0) return 0;
  const meanValue = f(sumValues / size);
  const slope = f(f(sumIdxValues - f(f(size * meanIndex) * meanValue)) / varianceTerm);
  const intercept = f(meanValue - f(slope * meanIndex));
  for (let i = 0; i < size; i++) resample[i] = resample[i]! - f(intercept + f(slope * i));

  return hanningWindow(resample, resample.length, size) ? size : 0;
}

function transformComplexComponents(data: Float32Array, size: number, step: number): boolean {
  if (size >= 129) return false;
  for (let i = 0; i < size; i += step * 2) {
    const a = i * 2;
    const b = a + step * 2;
    const rP1 = data[a]!;
    const iP1 = data[b]!;
    const rP2 = data[a + 1]!;
    const iP2 = data[b + 1]!;
    data[b] = rP1 - iP1;
    data[b + 1] = rP2 - iP2;
    data[a] = rP1 + iP1;
    data[a + 1] = rP2 + iP2;
  }
  return true;
}

function computeFFTStage(stageIndex: number, butterflyStep: number, data: Float32Array, maxIndex: number, sinCos: Float32Array): boolean {
  if (maxIndex >= 129) return false;
  let sc = (stageIndex - 1) * 2;
  for (let i = 1; i < butterflyStep; i++) {
    for (let j = i; j < maxIndex; j += butterflyStep * 2) {
      const a = j * 2;
      const b = a + butterflyStep * 2;
      const iPCurr = data[a + 1]!;
      const iPNext = data[b + 1]!;
      const rPCurr = data[a]!;
      const rPNext = data[b]!;
      const rDiff = f(rPCurr - rPNext);
      const iDiff = f(iPCurr - iPNext);
      data[b] = f(sinCos[sc]! * rDiff) - f(sinCos[sc + 1]! * iDiff);
      data[b + 1] = f(sinCos[sc + 1]! * rDiff) + f(sinCos[sc]! * iDiff);
      data[a] = rPCurr + rPNext;
      data[a + 1] = iPCurr + iPNext;
    }
    sc += stageIndex * 2;
  }
  return true;
}

function swapComplex(data: Float32Array, a: number, b: number): void {
  const r = data[b * 2]!;
  const i = data[b * 2 + 1]!;
  data[b * 2] = data[a * 2]!;
  data[b * 2 + 1] = data[a * 2 + 1]!;
  data[a * 2] = r;
  data[a * 2 + 1] = i;
}

function performFFT(data: Float32Array, size: number): boolean {
  const halfSize = Math.trunc(size / 2);
  const halfSize1 = halfSize - 1;
  if (size === 0 || halfSize * 2 === 0) return false;

  const sinCos = new Float32Array(halfSize1 * 2);
  const x = Math.PI / halfSize;
  const cosX = f(Math.cos(x));
  const sinX = -f(Math.sin(x));
  let cosCurr = cosX;
  let sinCurr = sinX;
  for (let i = 0; i < halfSize1; i++) {
    sinCos[i * 2] = cosCurr;
    sinCos[i * 2 + 1] = sinCurr;
    const tmp = f(cosCurr * sinX);
    cosCurr = f(f(cosCurr * cosX) - f(sinCurr * sinX));
    sinCurr = f(f(sinCurr * cosX) + tmp);
  }

  let partitionSize = size;
  let butterflyStep = 1;
  for (let stage = 0; stage < size; stage++) {
    partitionSize = Math.trunc(partitionSize / 2);
    if (!transformComplexComponents(data, size, partitionSize)) return false;
    if (!computeFFTStage(butterflyStep, partitionSize, data, size, sinCos)) return false;
    if (partitionSize === 1) break;
    butterflyStep *= 2;
  }

  // Bit reversal.
  const swapBoundary = Math.trunc(size / 2);
  let s = 0;
  for (let t = 1; t < size - 1; t++) {
    let n1 = swapBoundary;
    while (s >= n1) {
      s -= n1;
      n1 = Math.trunc(n1 / 2);
    }
    s += n1;
    if (s > t) swapComplex(data, t, s);
  }
  return true;
}

function calculateFFT(resample: Float32Array, length: number): boolean {
  const maxLength = resample.length - 2;
  const data = new Float32Array(maxLength * 2);
  const curLen = Math.min(length, maxLength);
  for (let j = 0; j < curLen; j++) data[j * 2] = resample[j]!;
  if (!performFFT(data, maxLength)) return false;

  resample.fill(0, 0, length);
  const maxHalfLength = Math.trunc(maxLength / 2) + 1;
  const scale = f(maxLength * 0.5);
  const power = (n: number): number => f(f(data[n + 1]! * data[n + 1]!) + f(data[n]! * data[n]!));
  for (let i = 0; i < maxHalfLength; i++) resample[i] = f(power(i * 2) * 2) / scale;
  resample[0] = power(0) / scale;
  resample[maxHalfLength - 1] = power((maxHalfLength - 1) * 2) / scale;
  return true;
}

interface FrequencyDomain {
  totalPsd: number;
  vlfPsd: number;
  lfPsd: number;
  hfPsd: number;
  lfHfVlfTotalPsd: number;
}

/** Float.compare without the NaN/-0 cases, which PSD values (sums of squares) never hit. */
const compare = (a: number, b: number): number => (a > b ? 1 : a < b ? -1 : 0);

function findDominantPeak(samples: Float32Array, length: number): number {
  if (length === 0) return -1;
  let maxValue = 0;
  let maxValueIndex = 0;
  for (let i = 0; i < length; i++) {
    if (samples[i]! > maxValue) {
      maxValue = samples[i]!;
      maxValueIndex = i;
    }
  }
  if (length < 3) return maxValueIndex;

  // processDataTrends: keep the indices where the trend does not change direction downwards.
  const trends: number[] = [];
  for (let i = 0; i < length - 1; i++) trends.push(compare(samples[i]!, samples[i + 1]!));
  const indices: number[] = [];
  for (let i = 0; i < length - 2 && indices.length < 40; i++) {
    const current = trends[i]!;
    const next = trends[i + 1]!;
    trends[i] = next > current ? 2 : next !== current ? 0 : 1;
    if (trends[i] !== 0) indices.push(i + 1);
  }
  if (indices.length === 0) return maxValueIndex;

  let peakValue = 0;
  let peakIndex = 0;
  for (const index of indices) {
    if (index >= length) return -1;
    if (samples[index]! > peakValue) {
      peakIndex = index;
      peakValue = samples[index]!;
    }
  }
  return peakIndex;
}

function frequencyDomain(resample: Float32Array, length: number): FrequencyDomain | undefined {
  if (!calculateFFT(resample, length)) return undefined;

  const freqStep = f(0.015625);
  const vlfSamples = new Float32Array(10);
  const hfSamples = new Float32Array(40);
  let vlfCount = 0;
  let hfCount = 0;
  let totalPsd = 0;
  let vlfPsd = 0;
  let lfPsd = 0;
  let hfPsd = 0;
  let lfHfVlfTotalPsd = 0;
  let peakFrequency = 0;
  let peakPower = 0;
  for (let n = 0; n < 65; n++) {
    const freq = f(freqStep * n);
    resample[n] = ((resample[n]! * 64.0) / length) * 0.5;
    const psd = f(freqStep * resample[n]!);
    totalPsd = f(totalPsd + psd);
    if (vlfCount >= vlfSamples.length || hfCount >= hfSamples.length) return undefined;
    // VLF 0-0.04 Hz, LF 0.04-0.15 Hz, HF 0.15-0.4 Hz.
    if (freq <= F_0_4) {
      lfHfVlfTotalPsd = f(lfHfVlfTotalPsd + psd);
      if (freq >= 0 && freq < F_0_04) {
        vlfPsd = f(vlfPsd + psd);
        vlfSamples[vlfCount++] = resample[n]!;
      } else if (freq >= F_0_04 && freq < F_0_15) {
        lfPsd = f(lfPsd + psd);
      } else if (freq >= F_0_15 && freq <= F_0_4) {
        hfPsd = f(hfPsd + psd);
        hfSamples[hfCount++] = resample[n]!;
      }
      if (freq >= F_0_15) {
        if (peakPower < resample[n]!) {
          peakPower = resample[n]!;
          peakFrequency = freq;
        }
      } else {
        peakPower = 0;
        peakFrequency = 0;
      }
    }
  }
  if (hfPsd === 0 || totalPsd === 0 || lfHfVlfTotalPsd === vlfPsd || lfHfVlfTotalPsd === 0) return undefined;

  const peakEnd = toInt((peakFrequency * 1.2) / freqStep);
  if (peakEnd >= length || totalPsd === 0) return undefined;
  if (findDominantPeak(vlfSamples, vlfCount) < 0 || findDominantPeak(hfSamples, hfCount) < 0) return undefined;
  return { totalPsd, vlfPsd, lfPsd, hfPsd, lfHfVlfTotalPsd };
}

function calculateHRV(rri: Int32Array, cumulative: Int32Array): number[] | undefined {
  const outliers = new Uint8Array(rri.length);
  const first = removeOutliers(rri, outliers);
  if (first < 0 || first > rri.length) return undefined;

  const td = timeDomain(rri, first, outliers);
  if (td === undefined) return undefined;

  const resample = new Float32Array(130);
  const size = prepareFrequencyDomain(first, rri, cumulative, resample, outliers);
  if (size === 0) return undefined;
  const fd = frequencyDomain(resample, size);
  if (fd === undefined) return undefined;

  const pVlf = f(f(fd.vlfPsd / fd.lfHfVlfTotalPsd) * 100.0);
  const pLf = f(f(fd.lfPsd / fd.lfHfVlfTotalPsd) * 100.0);

  const valid =
    td.medianNNICount >= 0 && td.medianNNICount <= 600 &&
    td.sdHR >= 1.0 && td.sdHR <= 20.0 &&
    td.rangeNNI >= 0 && td.rangeNNI <= 1000 &&
    td.rmsSD >= 0.0 && td.rmsSD <= 200.0 &&
    td.medianNNI >= 300 && td.medianNNI <= 1500 &&
    td.normVar >= 0.0 && td.normVar <= 2.0 &&
    pVlf >= 0.0 && pVlf <= 100.0;
  if (!valid) return undefined;
  return [td.medianNNICount, td.sdHR, td.rangeNNI, pVlf, td.rmsSD, td.medianNNI, td.normVar, fd.hfPsd, fd.lfPsd, pLf];
}

/**
 * The 10 HRV parameters the band takes for stress calibration, from a ~60 s RR measurement.
 * `rri` in ms, `sqi` per RR (only 100 counts), `signalTimeSeconds` the measurement length (51-69).
 * Undefined where Gadgetbridge returns null (too few/bad RRs, out-of-range results).
 */
export function calculateStressHrvParameters(rri: number[], sqi: number[], signalTimeSeconds: number): number[] | undefined {
  if (signalTimeSeconds <= 50 || signalTimeSeconds >= 70) return undefined;
  if (rri.length < 30 || rri.length > 210 || rri.length > sqi.length) return undefined;

  const kept: number[] = [];
  const keptSums: number[] = [];
  let sum = 0;
  for (let i = 0; i < rri.length; i++) {
    sum = (sum + rri[i]!) | 0;
    if (sqi[i] === 100) {
      kept.push(rri[i]!);
      keptSums.push(sum);
    }
  }
  if (kept.length < 30) return undefined;

  const filtered = Int32Array.from(kept);
  const cumulative = Int32Array.from(keptSums);
  let total = 0;
  let validCount = 0;
  for (const v of filtered) {
    if (v >= 400 && v <= 1400) {
      total += v;
      validCount++;
    }
  }
  if (cumulative[cumulative.length - 1]! > 65000) return undefined;
  if (validCount === 0 || total === 0) return undefined;

  const signalQuality = f(f(60 / f(f(total / validCount) / 1000)) * f(toInt(signalTimeSeconds) / 60));
  if (signalQuality < 0.2) return undefined;

  return calculateHRV(filtered, cumulative);
}

const NORMALIZATION_PARAMS: ReadonlyArray<readonly [number, number]> = [
  [19.381044, 9.474176],
  [5.5441837, 1.9308523],
  [184.17795, 54.48858],
  [33.487267, 25.893078],
  [32.97501, 16.267557],
  [677.911, 130.61485],
  [0.43178082, 0.1747625],
  [147.99915, 170.24158],
  [208.32425, 245.64342],
  [37.63596, 19.478745],
].map(([mean, sd]) => [f(mean!), f(sd!)] as const);
const SCORE_INIT_VALUE = f(3.835272);
const COEFFICIENTS = [0.16605523, 0.24399279, 0.0, 0.0, -0.07095941, -0.20609115, 0.0, -0.14579488, -0.09786916, 0.0].map(f);
const MIN_SCORE = 0;
const MAX_SCORE = 7;

/** Stress score factor (0-7) from the 10 HRV parameters. */
export function calculateScoreFactor(features: number[]): number {
  if (features.length < NORMALIZATION_PARAMS.length) throw new RangeError('expected 10 HRV parameters');
  let score = SCORE_INIT_VALUE;
  NORMALIZATION_PARAMS.forEach(([mean, sd], i) => {
    const normalized = f(f(f(features[i]!) - mean) / sd);
    score = f(score + f(normalized * COEFFICIENTS[i]!));
  });
  return Math.max(MIN_SCORE, Math.min(score, MAX_SCORE));
}

/** Score 15-90 shown to the user, from a score factor. */
export function calculateNormalizedFinalScore(factor: number): number {
  const clamped = Math.max(MIN_SCORE, Math.min(f(factor), MAX_SCORE));
  const score = Math.min(Math.max(toInt(f(f(clamped * 14) + 1.5)), 1), 99);
  return Math.min(Math.max(score, 15), 90);
}

/** Blend: 80 % what the user says (score clamped to 40-70), 20 % the measured factor. */
export function calibrateScoreFactor(userScore: number, factor: number): number {
  const calibrationScore = f(Math.max(40, Math.min(f(userScore), 70)));
  const calibrationFactor = f((f(calibrationScore - 1) * 7.0) / 98.0);
  const clamped = Math.max(MIN_SCORE, Math.min(calibrationFactor, MAX_SCORE));
  return f(clamped * 0.8 + f(factor) * 0.2);
}

/** Stress level 1-4 from a 15-90 score. */
export function calculateLevel(score: number): number {
  if (score <= 29) return 1;
  if (score <= 59) return 2;
  if (score <= 79) return 3;
  return 4;
}
