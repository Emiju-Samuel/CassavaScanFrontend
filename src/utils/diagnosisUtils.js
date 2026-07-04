const DB_NAME = 'CassavaDiagnosisDB';
const DB_VERSION = 2;
const STORE = 'diagnoses';

export const ensureUserId = () => {
  let userId = localStorage.getItem('userId');
  if (userId) return userId;

  const random =
    (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function' && globalThis.crypto.randomUUID()) ||
    `${Date.now()}_${Math.random().toString(16).slice(2)}`;

  userId = `user_${random}`;
  localStorage.setItem('userId', userId);
  return userId;
};

export const isOnline = () => navigator.onLine;

const openDb = () =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
        store.createIndex('savedAt', 'savedAt');
        store.createIndex('synced', 'synced');
      } else {
        const store = event.target.transaction.objectStore(STORE);
        if (!store.indexNames.contains('savedAt')) store.createIndex('savedAt', 'savedAt');
        if (!store.indexNames.contains('synced')) store.createIndex('synced', 'synced');
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

export const saveDiagnosisLocally = async (diagnosis) => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const request = store.add({
      ...diagnosis,
      savedAt: new Date().toISOString(),
      synced: Boolean(diagnosis.synced),
    });
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
  });
};

export const listPendingDiagnosesLocally = async () => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const store = tx.objectStore(STORE);
    const request = store.getAll();
    request.onsuccess = () => resolve((request.result || []).filter((row) => !row.synced));
    request.onerror = () => reject(request.error);
  });
};

export const markDiagnosisSynced = async (id) => {
  if (id === undefined || id === null) return false;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const request = store.get(id);
    request.onsuccess = () => {
      const row = request.result;
      if (!row) {
        resolve(false);
        return;
      }
      store.put({ ...row, synced: true, syncedAt: new Date().toISOString() });
    };
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
};

export const listDiagnosesLocally = async (limit = 50) => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const store = tx.objectStore(STORE);
    const request = store.getAll();
    request.onsuccess = () => {
      const rows = (request.result || []).sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
      resolve(rows.slice(0, limit));
    };
    request.onerror = () => reject(request.error);
  });
};

export const getTopDisease = (probabilities) => {
  const entries = Object.entries(probabilities || {});
  if (entries.length === 0) return 'Unknown';
  return entries.reduce((best, cur) => (cur[1] > best[1] ? cur : best))[0];
};

export const buildOfflineDiagnosis = ({ aiProbabilities, aiModelAvailable = true, observations }) => {
  const topDisease = getTopDisease(aiProbabilities);
  const aiConfidence = Number(aiProbabilities?.[topDisease] ?? 0);
  const modelLoaded = aiModelAvailable === true;
  const hasAiPrediction = modelLoaded && Object.keys(aiProbabilities || {}).length > 0;
  const forceSymptomDiagnosis = !modelLoaded || aiConfidence < 0.55;

  // Extract symptoms from observations
  const stemSpots = Boolean(observations?.stemSpots);
  const whiteflies = Boolean(observations?.whiteflies);
  const leafDistortion = Boolean(observations?.leafDistortion);
  const leafYellowing = Boolean(observations?.leafYellowing);
  const leafCurling = Boolean(observations?.leafCurling);
  const wilting = Boolean(observations?.wilting);
  const defoliation = Boolean(observations?.defoliation);
  const rootRot = Boolean(observations?.rootRot);
  const stemRot = Boolean(observations?.stemRot);
  const variety = String(observations?.variety || 'Unknown').trim() || 'Unknown';
  const plantAgeMonths = Number(observations?.plantAgeMonths ?? 0);

  // Count total symptoms for severity assessment
  const totalSymptoms = [
    stemSpots, whiteflies, leafDistortion, leafYellowing, leafCurling,
    wilting, defoliation, rootRot, stemRot
  ].filter(Boolean).length;

  let finalDiagnosis = topDisease;
  let confidence = aiConfidence;
  const recommendations = [];

  // When the model is unavailable or very low confidence, the questionnaire should drive the outcome.
  if (forceSymptomDiagnosis) {
    // ============ CMD SIGNATURE ============
    // Strong indicators: whiteflies + distortion, leaf curling, no root symptoms
    if ((whiteflies || leafDistortion || leafCurling) && !rootRot && !stemRot) {
      const cmdScore = (whiteflies ? 2 : 0) + (leafDistortion ? 2 : 0) + (leafCurling ? 1 : 0);
      
      if (cmdScore >= 4 || (whiteflies && leafDistortion)) {
        finalDiagnosis = 'Likely Cassava Mosaic Disease (CMD)';
        confidence = 0.75;
        recommendations.push('⚠️ Whiteflies and leaf distortion strongly suggest CMD.');
        recommendations.push('Immediately rogue (remove and burn) all infected plants.');
        recommendations.push('Control whitefly population—they spread the virus.');
        recommendations.push('Do not use stems from this field for replanting.');
        recommendations.push('Source certified clean planting material.');
      } else if (cmdScore >= 2) {
        finalDiagnosis = 'Suspected Cassava Mosaic Disease (CMD)';
        confidence = 0.55;
        recommendations.push('Symptoms suggest possible CMD infection.');
        recommendations.push('Monitor closely for the next 10–14 days.');
        recommendations.push('Look for increasing leaf distortion and whiteflies.');
        recommendations.push('If symptoms worsen, rogue the plant immediately.');
      }
    }
    // ============ CBSD SIGNATURE ============
    // Strong indicators: stem spots + root rot, affects older plants
    else if ((stemSpots || rootRot) && plantAgeMonths > 3) {
      const cbsdScore = (stemSpots ? 2 : 0) + (rootRot ? 3 : 0);
      
      if (cbsdScore >= 3) {
        finalDiagnosis = 'High probability of Cassava Brown Streak Disease (CBSD)';
        confidence = 0.8;
        recommendations.push('🚨 Root rot + stem spots on mature plant = strong CBSD indicator.');
        recommendations.push('UPROOT AND DESTROY the entire plant immediately.');
        recommendations.push('Inspect storage roots for brown/necrotic streaks.');
        recommendations.push('DO NOT use any stems from this plant or field.');
        recommendations.push('Burn or bury infected material deeply.');
        recommendations.push('Wait 3+ months before replanting in the same area.');
      } else if (cbsdScore >= 2) {
        finalDiagnosis = 'Suspected Cassava Brown Streak Disease (CBSD)';
        confidence = 0.65;
        recommendations.push('Stem spots on mature plant suggest possible CBSD.');
        recommendations.push('Check storage roots carefully for brown streaks.');
        recommendations.push('If root rot confirmed, uproot and destroy immediately.');
        recommendations.push('Do not use stems for replanting.');
      }
    }
    // ============ CBB SIGNATURE ============
    // Strong indicators: stem spots + defoliation/wilting
    else if ((stemSpots || defoliation) && (defoliation || wilting || leafYellowing)) {
      const cbbScore = (stemSpots ? 2 : 0) + (defoliation ? 2 : 0) + (wilting ? 1 : 0);
      
      if (cbbScore >= 3) {
        finalDiagnosis = 'Likely Cassava Bacterial Blight (CBB)';
        confidence = 0.72;
        recommendations.push('Stem spots + defoliation indicate bacterial blight.');
        recommendations.push('Prune and burn all infected stems and leaves.');
        recommendations.push('Improve field drainage to reduce bacterial spread.');
        recommendations.push('Avoid overhead irrigation—use drip irrigation if possible.');
        recommendations.push('Sterilize pruning tools between cuts.');
        recommendations.push('Use resistant varieties for future plantings.');
      } else {
        finalDiagnosis = 'Suspected Cassava Bacterial Blight (CBB)';
        confidence = 0.55;
        recommendations.push('Symptoms suggest possible bacterial blight.');
        recommendations.push('Improve field hygiene and drainage.');
        recommendations.push('Monitor for spread to other plants.');
      }
    }
    // ============ CGM SIGNATURE ============
    // Strong indicators: leaf curling + wilting, no major necrosis
    else if ((leafCurling || leafYellowing) && (wilting || defoliation) && !rootRot && !stemRot) {
      const cgmScore = (leafCurling ? 2 : 0) + (leafYellowing ? 1 : 0) + (wilting ? 1 : 0);
      
      if (cgmScore >= 3) {
        finalDiagnosis = 'Likely Cassava Green Mite (CGM) infestation';
        confidence = 0.68;
        recommendations.push('Leaf curling + yellowing suggest green mite damage.');
        recommendations.push('Apply neem oil or approved miticide spray.');
        recommendations.push('Spray lower leaf surfaces where mites hide.');
        recommendations.push('Improve weed control and field hygiene.');
        recommendations.push('If available, introduce natural predators (phytoseiid mites).');
        recommendations.push('Repeat treatment every 7–10 days for 3–4 weeks.');
      } else if (cgmScore >= 2) {
        finalDiagnosis = 'Possible Green Mite infestation';
        confidence = 0.5;
        recommendations.push('Symptoms may indicate mite damage.');
        recommendations.push('Examine lower leaf surfaces with magnification.');
        recommendations.push('If tiny moving dots visible, apply miticide.');
      }
    }
    // ============ BROWN SPOT SIGNATURE ============
    // Indicators: leaf yellowing + defoliation, no root/stem necrosis
    else if ((leafYellowing || defoliation) && !rootRot && !stemRot && !whiteflies) {
      const spotScore = (leafYellowing ? 1 : 0) + (defoliation ? 2 : 0);
      
      if (spotScore >= 2) {
        finalDiagnosis = 'Likely Cassava Brown Spot disease';
        confidence = 0.6;
        recommendations.push('Yellowing and defoliation suggest fungal brown spot.');
        recommendations.push('Remove and burn heavily affected leaves.');
        recommendations.push('Improve air circulation with proper plant spacing.');
        recommendations.push('Avoid evening watering to reduce leaf moisture.');
        recommendations.push('Apply fungicide if infection is severe or spreading.');
        recommendations.push('Ensure good drainage in the field.');
      } else {
        finalDiagnosis = 'Possible fungal disease';
        confidence = 0.45;
        recommendations.push('Symptoms may indicate a fungal infection.');
        recommendations.push('Improve field hygiene and air circulation.');
      }
    }
    // ============ NO SPECIFIC SYMPTOMS ============
    else if (totalSymptoms === 0) {
      finalDiagnosis = 'Plant appears healthy based on visible symptoms';
      confidence = 0.8;
      recommendations.push('✓ No obvious disease symptoms reported.');
      recommendations.push('Continue good agronomic practices.');
      recommendations.push('Maintain regular monitoring—early detection saves crops.');
      recommendations.push('Ensure adequate spacing for air circulation.');
      recommendations.push('Control weeds to reduce pest harborage.');
    }
    // ============ UNCERTAIN - Mixed Symptoms ============
    else {
      finalDiagnosis = 'Uncertain diagnosis (mixed symptoms)';
      confidence = 0.4;
      const symptomsStr = [
        stemSpots && 'stem spots',
        whiteflies && 'whiteflies',
        leafDistortion && 'distortion',
        leafYellowing && 'yellowing',
        leafCurling && 'curling',
        wilting && 'wilting',
        defoliation && 'leaf drop',
        rootRot && 'root rot',
        stemRot && 'stem rot'
      ].filter(Boolean).join(', ');
      
      recommendations.push(`Observed symptoms: ${symptomsStr}`);
      recommendations.push('Multiple symptoms detected—could be multiple issues.');
      recommendations.push('Re-capture a clearer image focusing on affected leaf.');
      recommendations.push('Consider environmental factors: water stress, poor soil.');
      recommendations.push('If symptoms worsen, uproot the plant and examine roots.');
    }

    // Add general recommendations
    recommendations.push('Document this diagnosis for future reference.');
    if (variety !== 'Unknown') {
      recommendations.push(`Variety: ${variety} — consider resistant varieties if issues occur.`);
    }

    return {
      finalDiagnosis,
      confidence,
      aiTopDisease: modelLoaded ? topDisease : 'No AI prediction available',
      recommendations,
      diagnosisMethod: modelLoaded ? 'Symptom-first fallback (low confidence)' : 'Offline (farmer observations only - AI unavailable)',
    };
  }

  // ============ WITH AI PREDICTION ============
  // If we have AI prediction, use it as anchor but enhance with symptoms

  switch (String(topDisease).toUpperCase()) {
    case 'CMD':
      if (aiConfidence > 0.75 && (stemSpots || whiteflies || leafDistortion)) {
        finalDiagnosis = 'Confirmed Cassava Mosaic Disease (CMD)';
        confidence = Math.min(0.98, aiConfidence + 0.15);
        recommendations.push('✓ AI + symptoms confirm CMD.');
        recommendations.push('Immediately rogue (remove and burn) all infected plants.');
        recommendations.push('Do not use stems from this field for next planting.');
        recommendations.push('Source certified clean stems from approved dealers.');
      } else if (aiConfidence > 0.55) {
        finalDiagnosis = 'Suspected Cassava Mosaic Disease (CMD)';
        recommendations.push('Monitor the plant closely for the next 10–14 days.');
        recommendations.push('Control whitefly population where possible.');
      } else {
        finalDiagnosis = 'Possible early CMD';
        recommendations.push('Re-capture an image of younger leaves in better lighting.');
      }
      break;

    case 'CBSD':
      if (aiConfidence > 0.7 && (rootRot || stemSpots) && plantAgeMonths > 3) {
        finalDiagnosis = 'High risk of Cassava Brown Streak Disease (CBSD)';
        confidence = Math.min(0.95, aiConfidence + 0.1);
        recommendations.push('✓ AI + symptoms + age confirm high CBSD risk.');
        recommendations.push('Uproot and destroy the entire plant.');
        recommendations.push('Inspect storage roots for brown necrotic streaks.');
        recommendations.push('Avoid using any stems from this farm for planting.');
      } else if (!whiteflies && leafYellowing) {
        finalDiagnosis = 'Possible nutrient deficiency (unlikely CBSD)';
        confidence = aiConfidence * 0.6;
        recommendations.push('Consider soil testing for nutrient deficiency.');
      } else {
        finalDiagnosis = 'Suspected Cassava Brown Streak Disease (CBSD)';
        recommendations.push('Monitor root development carefully.');
      }
      break;

    case 'CBB':
      if (aiConfidence > 0.65 && (stemSpots || leafDistortion || defoliation)) {
        finalDiagnosis = 'Confirmed Cassava Bacterial Blight (CBB)';
        recommendations.push('✓ AI + symptoms confirm CBB.');
        recommendations.push('Cut and burn infected stems and leaves.');
        recommendations.push('Avoid overhead irrigation (use drip if possible).');
        recommendations.push('Use resistant varieties where available.');
      } else {
        finalDiagnosis = 'Suspected Cassava Bacterial Blight (CBB)';
        recommendations.push('Improve field sanitation and drainage.');
      }
      break;

    case 'CGM':
      finalDiagnosis = 'Cassava Green Mite (CGM) infestation';
      if (leafCurling || wilting) {
        confidence = Math.min(0.9, aiConfidence + 0.1);
        recommendations.push('✓ Symptoms support green mite diagnosis.');
      }
      recommendations.push('Apply neem oil or approved miticide.');
      recommendations.push('Introduce natural predators if available.');
      recommendations.push('Improve weed control and field hygiene.');
      break;

    case 'BROWN SPOT':
    case 'CASSAVA BROWN SPOT':
      if (stemSpots && rootRot && plantAgeMonths > 3) {
        finalDiagnosis = 'Suspected Cassava Brown Streak Disease (CBSD)';
        confidence = Math.max(0.65, aiConfidence * 0.9);
        recommendations.push('Symptoms show stem spots and root rot on mature plant—CBSD is more likely than brown spot.');
        recommendations.push('Uproot and destroy the plant if root rot is confirmed.');
        recommendations.push('Avoid using any stems from this plant for replanting.');
      } else {
        finalDiagnosis = 'Cassava Brown Spot disease';
        if (defoliation || leafYellowing) {
          confidence = Math.min(0.9, aiConfidence + 0.05);
        }
        recommendations.push('Remove and destroy affected leaves.');
        recommendations.push('Improve air circulation by proper spacing.');
        recommendations.push('Apply fungicide if infection is widespread.');
      }
      break;

    case 'HEALTHY':
    default:
      if (aiConfidence >= 0.8 && totalSymptoms === 0) {
        finalDiagnosis = 'Healthy plant';
        confidence = 0.95;
        recommendations.push('✓ AI confirms healthy plant.');
        recommendations.push('Continue good agronomic practices.');
        recommendations.push('Regular monitoring is still recommended.');
      } else if (totalSymptoms > 0) {
        finalDiagnosis = 'Uncertain / possible early infection';
        confidence = aiConfidence * 0.7;
        recommendations.push('AI suggests healthy but symptoms observed.');
        recommendations.push('Re-capture an image focusing on affected areas.');
        recommendations.push('Monitor the plant for the next 7 days.');
      } else {
        finalDiagnosis = 'Plant appears healthy';
        recommendations.push('Continue good agronomic practices.');
        recommendations.push('Regular monitoring is recommended.');
      }
      break;
  }

  recommendations.push('Document this diagnosis for future reference.');
  if (variety !== 'Unknown') recommendations.push(`Variety: ${variety} — consider resistant varieties next season.`);

  return {
    finalDiagnosis,
    confidence,
    aiTopDisease: topDisease,
    recommendations,
    diagnosisMethod: hasAiPrediction ? 'Hybrid (AI + on-device rules)' : 'Offline (AI + on-device rules)',
  };
};
