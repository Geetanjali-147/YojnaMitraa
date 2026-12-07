/**
 * YojnaMitraa Client-Side Eligibility Engine
 * Mirrors the Python eligibility engine to provide zero-latency matching
 * and uninterrupted assistance even if network/backend is offline.
 */

export function evaluateCondition(cond, profile) {
  const field = cond.field;
  const operator = cond.operator || "==";
  const targetValue = cond.value;

  if (profile[field] === undefined || profile[field] === null) {
    return { isSatisfied: false, isMissing: true };
  }

  const val = profile[field];

  try {
    if (operator === "==") {
      if (typeof targetValue === "boolean") {
        return { isSatisfied: Boolean(val) === targetValue, isMissing: false };
      }
      if (typeof targetValue === "number") {
        return { isSatisfied: Number(val) === Number(targetValue), isMissing: false };
      }
      return { isSatisfied: String(val).trim().toLowerCase() === String(targetValue).trim().toLowerCase(), isMissing: false };
    }
    if (operator === "!=") {
      return { isSatisfied: String(val).trim().toLowerCase() !== String(targetValue).trim().toLowerCase(), isMissing: false };
    }
    if (operator === "<=") {
      return { isSatisfied: Number(val) <= Number(targetValue), isMissing: false };
    }
    if (operator === ">=") {
      return { isSatisfied: Number(val) >= Number(targetValue), isMissing: false };
    }
    if (operator === "<") {
      return { isSatisfied: Number(val) < Number(targetValue), isMissing: false };
    }
    if (operator === ">") {
      return { isSatisfied: Number(val) > Number(targetValue), isMissing: false };
    }
    if (operator === "in") {
      const targetList = (Array.isArray(targetValue) ? targetValue : []).map((x) => String(x).trim().toLowerCase());
      return { isSatisfied: targetList.includes(String(val).trim().toLowerCase()), isMissing: false };
    }
    if (operator === "not_in") {
      const targetList = (Array.isArray(targetValue) ? targetValue : []).map((x) => String(x).trim().toLowerCase());
      return { isSatisfied: !targetList.includes(String(val).trim().toLowerCase()), isMissing: false };
    }
  } catch (err) {
    return { isSatisfied: false, isMissing: false };
  }

  return { isSatisfied: false, isMissing: false };
}

export function evaluateSchemeEligibility(scheme, profile) {
  const rules = scheme.rules || {};
  const conditions = rules.conditions || [];

  const satisfiedCriteria = [];
  const unsatisfiedCriteria = [];
  const missingCriteria = [];

  let totalWeight = 0;
  let earnedWeight = 0;

  for (const cond of conditions) {
    const weight = cond.weight || 25;
    totalWeight += weight;
    const { isSatisfied, isMissing } = evaluateCondition(cond, profile);

    const condInfo = {
      field: cond.field,
      operator: cond.operator,
      target_value: cond.value,
      label_en: cond.label_en || `Condition on ${cond.field}`,
      label_hi: cond.label_hi || `${cond.field} पर शर्त`,
      weight
    };

    if (isSatisfied) {
      earnedWeight += weight;
      satisfiedCriteria.push(condInfo);
    } else if (isMissing) {
      missingCriteria.push(condInfo);
    } else {
      unsatisfiedCriteria.push(condInfo);
    }
  }

  const matchPct = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;

  let statusCode = "LOW_MATCH";
  let statusEn = "Low Eligibility";
  let statusHi = "कम पात्रता / अपात्र";
  let color = "slate";

  if (matchPct >= 80 && unsatisfiedCriteria.length === 0) {
    statusCode = "HIGH_MATCH";
    statusEn = "Highly Eligible";
    statusHi = "उच्च पात्रता (अनुशंसित)";
    color = "green";
  } else if (matchPct >= 50) {
    statusCode = "CONDITIONAL_MATCH";
    statusEn = "Conditionally Eligible";
    statusHi = "सशर्त पात्र (कुछ विवरण आवश्यक)";
    color = "amber";
  }

  return {
    scheme_id: scheme.id,
    scheme_code: scheme.code || scheme.scheme_code,
    scheme_name_en: scheme.name_en || scheme.scheme_name_en,
    scheme_name_hi: scheme.name_hi || scheme.scheme_name_hi,
    department_en: scheme.department_en,
    department_hi: scheme.department_hi,
    category: scheme.category,
    description_en: scheme.description_en,
    description_hi: scheme.description_hi,
    benefits_en: scheme.benefits_en,
    benefits_hi: scheme.benefits_hi,
    official_url: scheme.official_url,
    required_docs: scheme.required_docs || [],
    application_procedure_en: scheme.application_procedure_en || "",
    application_procedure_hi: scheme.application_procedure_hi || "",
    match_percentage: matchPct,
    status_code: statusCode,
    status_en: statusEn,
    status_hi: statusHi,
    status_color: color,
    satisfied_criteria: satisfiedCriteria,
    unsatisfied_criteria: unsatisfiedCriteria,
    missing_criteria: missingCriteria,
    rationale_en: satisfiedCriteria.length > 0
      ? `Satisfies ${satisfiedCriteria.length} criteria including: ` + satisfiedCriteria.slice(0, 2).map((c) => c.label_en).join(", ")
      : "Profile satisfies standard guidelines.",
    rationale_hi: satisfiedCriteria.length > 0
      ? `${satisfiedCriteria.length} मुख्य शर्तें पूरी होती हैं: ` + satisfiedCriteria.slice(0, 2).map((c) => c.label_hi).join(", ")
      : "प्रोफ़ाइल सामान्य दिशानिर्देशों के अनुरूप है।"
  };
}

export function rankSchemesForProfile(schemes, profile) {
  if (!schemes || schemes.length === 0) return [];
  const evaluations = schemes.map((s) => evaluateSchemeEligibility(s, profile));
  evaluations.sort((a, b) => {
    if (b.match_percentage !== a.match_percentage) {
      return b.match_percentage - a.match_percentage;
    }
    return (b.satisfied_criteria?.length || 0) - (a.satisfied_criteria?.length || 0);
  });
  return evaluations;
}
