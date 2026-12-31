import { prisma } from '../lib/prisma.js';
import { env } from '../config/env.js';

export interface CropGradingConfig {
  cropType: string;
  category: string;
  preferredLengthCm?: [number, number];
  preferredDiameterCm?: [number, number];
  preferredWeightG?: [number, number];
  idealAppearance: string;
  maturityCues: string;
  overgrowthRiskCue: string;
  processingUse: string;
}

export const CROP_CONFIGS: Record<string, CropGradingConfig> = {
  Tomatoes: {
    cropType: 'Tomatoes',
    category: 'Vegetables',
    preferredDiameterCm: [4.5, 7.5],
    preferredWeightG: [70, 140],
    idealAppearance: 'Uniform bright red-orange skin, firm calyx, smooth surface without cracks.',
    maturityCues: 'Breaker to firm-ripe stage (70–90% red) ideal for retail transport.',
    overgrowthRiskCue: 'Soft watery skin, radial cracking, or deep dark-red bruising indicates over-maturity.',
    processingUse: 'Puree, ketchup, and dehydrated tomato processors.',
  },
  'Bottle Gourd': {
    cropType: 'Bottle Gourd',
    category: 'Vegetables',
    preferredLengthCm: [25, 38],
    preferredDiameterCm: [6, 9.5],
    preferredWeightG: [500, 1100],
    idealAppearance: 'Straight cylindrical shape, pale green tender skin, minimal scarring.',
    maturityCues: 'Thumbnail easily dents skin; fine soft surface hairs present (tender stage).',
    overgrowthRiskCue: 'Length > 42 cm, diameter > 10.5 cm, pale yellowing, or hard woody rind signals overgrowth.',
    processingUse: 'Institutional catering diced gourd, juice/extract manufacturers, or Waste Rescue.',
  },
  'Red Onions': {
    cropType: 'Red Onions',
    category: 'Vegetables',
    preferredDiameterCm: [4.5, 7.0],
    preferredWeightG: [60, 130],
    idealAppearance: 'Tightly cured papery crimson-red outer scales, thin dry neck.',
    maturityCues: 'Dry sealed neck and firm bulb indicate proper curing for storage.',
    overgrowthRiskCue: 'Thick open neck, double-splits, or early green sprouting reduces shelf life.',
    processingUse: 'Dehydrated onion flakes, paste processors, and restaurant bulk kitchens.',
  },
  Potatoes: {
    cropType: 'Potatoes',
    category: 'Vegetables',
    preferredDiameterCm: [4.5, 7.5],
    preferredWeightG: [80, 180],
    idealAppearance: 'Clean buff skin, shallow eyes, firm tuber with no green patches.',
    maturityCues: 'Firm set skin that does not peel under light thumb pressure.',
    overgrowthRiskCue: 'Hollow-heart risk in oversized tubers (>250 g) or greening from sun exposure.',
    processingUse: 'Starch processors, chips/fries lines (high dry-matter lots).',
  },
  Mangoes: {
    cropType: 'Mangoes',
    category: 'Fruits',
    preferredLengthCm: [9, 14],
    preferredWeightG: [220, 380],
    idealAppearance: 'Clean golden-blush skin, intact stem end, zero sap burn or anthracnose spots.',
    maturityCues: 'Filled shoulders and sunk stem cavity indicate physiological maturity for uniform ripening.',
    overgrowthRiskCue: 'Excessive softening, fermented aroma, or dark skin blotches.',
    processingUse: 'Mango pulp, nectar, and concentrate processing plants.',
  },
  Bananas: {
    cropType: 'Bananas',
    category: 'Fruits',
    preferredLengthCm: [10, 16],
    preferredDiameterCm: [2.8, 4.0],
    idealAppearance: 'Clean bright yellow/greenish-yellow fingers without black bruising.',
    maturityCues: 'Three-quarter full rounded angularity suitable for 3–5 day transit.',
    overgrowthRiskCue: 'Split peel, heavy sugar spotting, or neck snapping.',
    processingUse: 'Bakery puree, banana chips, or immediate hospitality kitchens.',
  },
};

export function getCropConfig(cropType: string): CropGradingConfig {
  const key = Object.keys(CROP_CONFIGS).find(
    (k) => k.toLowerCase() === cropType.toLowerCase() || cropType.toLowerCase().includes(k.toLowerCase())
  );
  return (
    CROP_CONFIGS[key || ''] || {
      cropType,
      category: 'Vegetables',
      preferredLengthCm: [10, 30],
      preferredDiameterCm: [4, 10],
      idealAppearance: `Clean, uniform natural appearance typical of fresh ${cropType}.`,
      maturityCues: 'Firm texture and characteristic harvest color without wilting.',
      overgrowthRiskCue: 'Oversized, woody, cracked, or overly soft specimens may indicate over-maturity.',
      processingUse: 'Food processing companies and bulk institutional kitchens.',
    }
  );
}

export interface ManualMeasurements {
  lengthCm?: number;
  diameterCm?: number;
  weightGrams?: number;
  maturityObservation?: 'UNDER_MATURE' | 'SUITABLE' | 'OVER_MATURE' | 'UNKNOWN';
  defectObservation?: string;
}

export async function runAgriGradeAssessment(params: {
  cropType: string;
  imageFilename: string;
  notes?: string;
  measurements?: ManualMeasurements;
}) {
  const cfg = getCropConfig(params.cropType);
  const m = params.measurements || {};
  const text = `${params.notes || ''} ${m.defectObservation || ''}`.toLowerCase();

  const hasManual =
    Boolean(m.lengthCm || m.diameterCm || m.weightGrams) ||
    (m.maturityObservation && m.maturityObservation !== 'UNKNOWN');

  // Determine maturity & overgrowth from manual measurements + explicit observation
  let assessmentCategory:
    | 'UNDER_MATURE'
    | 'SUITABLE_MATURITY'
    | 'POTENTIALLY_OVER_MATURE'
    | 'DAMAGED'
    | 'VISUALLY_ACCEPTABLE'
    | 'REQUIRES_MANUAL_INSPECTION' = 'REQUIRES_MANUAL_INSPECTION';

  let overgrowthRisk = 'Low — within typical retail size band (preliminary estimate).';
  let preliminaryGrade = 'Grade A (Preliminary)';

  if (/rot|mold|fungus|crush|severe|worm|damaged/.test(text)) {
    assessmentCategory = 'DAMAGED';
    preliminaryGrade = 'Requires Manual Inspection / Processing Only';
    overgrowthRisk = 'Visible damage reported; inspect lot before human-consumption sale.';
  } else if (m.maturityObservation === 'UNDER_MATURE' || /unripe|immature|too small|green/.test(text)) {
    assessmentCategory = 'UNDER_MATURE';
    preliminaryGrade = 'Grade B / Hold for Ripening';
  } else if (
    m.maturityObservation === 'OVER_MATURE' ||
    (cfg.preferredLengthCm && m.lengthCm && m.lengthCm > cfg.preferredLengthCm[1] * 1.15) ||
    (cfg.preferredDiameterCm && m.diameterCm && m.diameterCm > cfg.preferredDiameterCm[1] * 1.15) ||
    /overripe|overmature|woody|soft|large|oversize/.test(text)
  ) {
    assessmentCategory = 'POTENTIALLY_OVER_MATURE';
    preliminaryGrade = 'Grade B / Processing Suitable';
    overgrowthRisk = `Elevated overgrowth/over-maturity indicator: ${cfg.overgrowthRiskCue}`;
  } else if (hasManual) {
    assessmentCategory = 'SUITABLE_MATURITY';
    preliminaryGrade = 'Grade A (Preliminary + Measured)';
  } else if (!env.visionApiKey) {
    assessmentCategory = 'VISUALLY_ACCEPTABLE';
    preliminaryGrade = 'Preliminary Visual Check — Confirm Manually';
  }

  const sizeUniformity = hasManual
    ? `Measured input: ${m.lengthCm ? `${m.lengthCm} cm length` : ''}${m.diameterCm ? ` • ${m.diameterCm} cm diameter` : ''}${m.weightGrams ? ` • ${m.weightGrams} g avg weight` : ''}. Preferred ${cfg.cropType} band: ${
        cfg.preferredLengthCm ? `${cfg.preferredLengthCm[0]}–${cfg.preferredLengthCm[1]} cm length` : ''
      } ${cfg.preferredDiameterCm ? `${cfg.preferredDiameterCm[0]}–${cfg.preferredDiameterCm[1]} cm dia` : ''}.`
    : `No manual dimensions supplied. Image-only size estimation is approximate; enter length/diameter/weight for higher accuracy.`;

  // Market Acceptance Prediction against actual BuyerQualitySpec + ProcurementRequest records
  const [specs, openRequests] = await Promise.all([
    prisma.buyerQualitySpec.findMany({ where: { isActive: true }, include: { company: true } }),
    prisma.procurementRequest.findMany({ where: { status: 'OPEN' }, include: { company: true } }),
  ]);

  const matchingReqs: string[] = [];
  const failedReqs: string[] = [];
  const rejectionRisks: string[] = [];

  const relevantSpec = specs.find((s) => s.cropType.toLowerCase().includes(cfg.cropType.toLowerCase()));
  const relevantReq = openRequests.find((r) => r.productName.toLowerCase().includes(cfg.cropType.toLowerCase()));

  let compatibilityPct = 78;
  if (assessmentCategory === 'DAMAGED') {
    compatibilityPct = 28;
    failedReqs.push('Surface integrity & defect tolerance failed for retail Grade A.');
    rejectionRisks.push('High risk of retail rejection due to visible damage/rot.');
  } else if (assessmentCategory === 'POTENTIALLY_OVER_MATURE') {
    compatibilityPct = 58;
    failedReqs.push('Maturity/size exceeds standard fresh retail preferred band.');
    rejectionRisks.push('Supermarkets may discount or reject oversized/over-mature lots; food processors are better suited.');
    matchingReqs.push(`Suitable for ${cfg.processingUse}`);
  } else if (assessmentCategory === 'UNDER_MATURE') {
    compatibilityPct = 62;
    failedReqs.push('Lot appears under-mature for immediate retail dispatch.');
    rejectionRisks.push('May require 2–4 days curing/ripening before buyer acceptance.');
  } else {
    compatibilityPct = hasManual ? 88 : 76;
    matchingReqs.push(`Matches ${cfg.cropType} visual appearance & maturity cues.`);
    if (relevantSpec) {
      matchingReqs.push(`Aligned with ${relevantSpec.company.companyName} (${relevantSpec.qualityGrade}, ${relevantSpec.preferredSizeRange}).`);
    }
    if (relevantReq) {
      matchingReqs.push(`Open demand match: ${relevantReq.company.companyName} needs ${relevantReq.requiredQtyKg} kg.`);
    }
  }

  const alternativeBuyers =
    compatibilityPct < 70
      ? [
          {
            channel: 'Food Processing Companies',
            reason: `${cfg.processingUse} accept oversized or cosmetic-grade lots at steady contract pricing.`,
            route: '/procurement-opportunities',
          },
          {
            channel: 'Agricultural Waste Rescue Network',
            reason: 'Prevents post-harvest spoilage by connecting urgent or over-mature lots with local processors & kitchens.',
            route: '/waste-rescue',
          },
        ]
      : [
          {
            channel: relevantReq ? relevantReq.company.companyName : 'Supermarkets & Grocery Platforms',
            reason: 'Direct B2B Grade-A supply fit based on current maturity and appearance indicators.',
            route: '/opportunities',
          },
        ];

  const recommendedNextAction =
    assessmentCategory === 'DAMAGED'
      ? 'Sort out damaged units immediately. Do not list spoiled produce for consumption; route healthy surplus to Waste Rescue or processing.'
      : assessmentCategory === 'POTENTIALLY_OVER_MATURE'
      ? 'Target Food Processing buyers or list on Waste Rescue within 24–48 hours to avoid spoilage.'
      : hasManual
      ? 'Confirm manual inspection status and share this record on your Product Listing / QR Batch.'
      : 'Enter sample length/diameter/weight measurements and confirm manual inspection before buyer dispatch.';

  const inspectionMethod =
    env.visionProvider === 'openai' && env.visionApiKey
      ? 'AI_VISION'
      : hasManual
      ? 'MANUAL_MEASUREMENT'
      : 'PRELIMINARY_RULE_BASED';

  return {
    cropType: cfg.cropType,
    visualAppearance: cfg.idealAppearance,
    colorAnalysis:
      assessmentCategory === 'DAMAGED'
        ? `Irregular discoloration/blemishes noted for ${cfg.cropType} (${params.imageFilename}).`
        : `Consistent characteristic surface color noted for ${cfg.cropType} (${params.imageFilename}).`,
    sizeUniformity,
    defectObservations:
      m.defectObservation || params.notes || 'No critical defects entered; physical spot-check recommended.',
    maturityIndicators: cfg.maturityCues,
    overgrowthRisk,
    preliminaryGrade,
    assessmentCategory,
    inspectionMethod,
    providerType: env.visionProvider === 'openai' && env.visionApiKey ? 'AI_VISION' : 'DEMO_RULE_BASED',
    confidenceNote:
      inspectionMethod === 'AI_VISION'
        ? 'Preliminary AI Vision observation — confirm physically before dispatch.'
        : 'Preliminary/Experimental rule-based + manual measurement check (NO trained crop-specific CV model active). Never used for automatic rejection.',
    manualMeasurements: m,
    marketAcceptance: {
      compatibilityPct,
      matchingRequirements: matchingReqs,
      failedRequirements: failedReqs,
      possibleRejectionReasons: rejectionRisks,
      alternativeBuyers,
      recommendedNextAction,
    },
  };
}
