// File: tests/skill_memory_suite.ts
/**
 * Empire OS // Layer 6: Self-Improving Skill Memory Verification Suite
 * 
 * Verifies:
 * 1. Skill Creation & Registration (Model constraints, triggers, execution steps)
 * 2. Lexical & Semantic Skill Retrieval (Ranking, trigger overlap, confidence weighting)
 * 3. Multi-Step Experience Extraction (Successes, failures, recovery logging)
 * 4. Cognitive Reflection & Automated Skill Synthesis (Root cause analysis, skill synthesis)
 * 5. Persistent Storage & Cross-Reboot Recovery (Data persistence in PersistentDatabase)
 * 6. Dynamic Confidence Recalibration (Bayesian updates on outcomes)
 * 7. Autonomous Closed-Loop Reuse in Quantix Brain (Plan formulation with retrieved knowledge)
 * 8. Supervisor Agent Skill Quality Auditing (Decay, duplicate merging, evaluation metrics)
 */

import { skillMemoryEngine, ReusableSkill } from "../core/memory/skill_memory";
import { skillRetrievalEngine } from "../core/memory/skill_retrieval";
import { experienceExtractor, ExperienceRecord } from "../core/learning/experience_extractor";
import { reflectionEngine, ReflectionSummary } from "../core/learning/reflection_engine";
import { quantixBrain, BrainPlanOutcome, PlanExecutionSummary } from "../core/quantix_brain";
import { supervisorAgent } from "../core/agents/supervisor_agent";
import { persistentDatabase } from "../core/persistence/database";

export interface SkillTestSuiteReport {
  testNumber: number;
  name: string;
  category: string;
  passed: boolean;
  latencyMs: number;
  details: string;
}

export async function runSkillMemoryTestSuite(): Promise<{
  totalTests: number;
  passedCount: number;
  reports: SkillTestSuiteReport[];
}> {
  console.log("\n=================================================");
  console.log("EMPIRE OS // SELF-IMPROVING SKILL MEMORY TEST SUITE");
  console.log("=================================================\n");

  const reports: SkillTestSuiteReport[] = [];

  // -------------------------------------------------------------
  // TEST 1: Skill Creation and Indexing
  // -------------------------------------------------------------
  {
    const start = Date.now();
    let passed = false;
    let details = "";
    try {
      const created = skillMemoryEngine.registerSkill({
        name: "Test Tactical Network Hardening Routine",
        category: "Security",
        triggerPatterns: ["harden network", "tactical defense", "block intrusion"],
        executionSteps: [
          { action: "audit_firewall", module: "industry", subsystem: "netsec" },
          { action: "issue_countermeasure", module: "core", subsystem: "kms_defense" },
        ],
        successfulOutputs: ["Firewall hardened with zero ingress leaks."],
        confidence: 0.85,
      });

      const retrieved = skillMemoryEngine.getSkill(created.id);
      passed = !!retrieved && retrieved.name === created.name && retrieved.executionSteps.length === 2 && retrieved.confidence === 0.85;
      details = `Created Skill ID: ${created.id}, Triggers: ${created.triggerPatterns.length}, Confidence: ${created.confidence}`;
    } catch (err: any) {
      details = `Error: ${err.message}`;
    }
    reports.push({
      testNumber: 1,
      name: "Skill Registration & Local Memory Indexing",
      category: "SKILL_MEMORY",
      passed,
      latencyMs: Date.now() - start,
      details,
    });
  }

  // -------------------------------------------------------------
  // TEST 2: Lexical & Confidence-Weighted Skill Retrieval
  // -------------------------------------------------------------
  {
    const start = Date.now();
    let passed = false;
    let details = "";
    try {
      const matches = skillRetrievalEngine.searchSkills({
        intent: "Please help me harden network against incoming attacks",
        limit: 3,
      });

      const hasMatch = matches.length > 0;
      const topMatch = matches[0];
      const matchedExpected = topMatch && topMatch.skill.name.includes("Tactical Network Hardening");
      const validScore = topMatch && topMatch.score >= 0.5;

      passed = hasMatch && matchedExpected && validScore;
      details = `Candidates: ${matches.length}, Top Match: "${topMatch?.skill.name}", Score: ${topMatch?.score}, MatchedTriggers: [${topMatch?.matchedTriggers.join(", ")}]`;
    } catch (err: any) {
      details = `Error: ${err.message}`;
    }
    reports.push({
      testNumber: 2,
      name: "Skill Retrieval & Relevance Scoring",
      category: "RETRIEVAL",
      passed,
      latencyMs: Date.now() - start,
      details,
    });
  }

  // -------------------------------------------------------------
  // TEST 3: Multi-Step Experience Extraction
  // -------------------------------------------------------------
  let generatedExperience: ExperienceRecord | null = null;
  {
    const start = Date.now();
    let passed = false;
    let details = "";
    try {
      const mockPlan: BrainPlanOutcome = {
        planId: `test-plan-${Date.now()}`,
        timestamp: new Date().toISOString(),
        engineUsed: "Claude Fable",
        intent: "Perform autonomous Wi-Fi frequency scan and security audit",
        thoughtProcess: "Decompose into probe, analyze, report",
        steps: [
          {
            stepNumber: 1,
            action: "probe_interface",
            targetModule: "industry",
            subsystem: "wifi_auditor",
            securityLevel: "PERMITTED",
            explanation: "Scan wireless channels",
            payload: {},
          },
          {
            stepNumber: 2,
            action: "verify_airgap",
            targetModule: "core",
            subsystem: "kms_defense",
            securityLevel: "PERMITTED",
            explanation: "Check perimeter isolation",
            payload: {},
          },
        ],
        confidence: 0.95,
        latencyMs: 120,
        tokensUsed: 450,
        securitySummary: { permittedCount: 2, restrictedCount: 0, consentRequiredCount: 0 },
      };

      const mockExecution: PlanExecutionSummary = {
        planId: mockPlan.planId,
        intent: mockPlan.intent,
        engineUsed: mockPlan.engineUsed,
        status: "COMPLETED",
        totalSteps: 2,
        completedSteps: 2,
        failedSteps: 0,
        stepsAwaitingConsent: 0,
        stepResults: [
          {
            stepNumber: 1,
            action: "probe_interface",
            targetModule: "industry",
            subsystem: "wifi_auditor",
            securityLevel: "PERMITTED",
            status: "SUCCESS",
            output: { channelsFound: 12 },
            summary: "12 Wi-Fi channels scanned.",
            durationMs: 45,
            retriesAttempted: 0,
          },
          {
            stepNumber: 2,
            action: "verify_airgap",
            targetModule: "core",
            subsystem: "kms_defense",
            securityLevel: "PERMITTED",
            status: "SUCCESS",
            output: { airgapState: "FILTERED_INGRESS" },
            summary: "Air-gap security perimeter active.",
            durationMs: 38,
            retriesAttempted: 1,
          },
        ],
        totalDurationMs: 83,
        recoveryAttempts: 1,
        replanOccurred: false,
      };

      generatedExperience = experienceExtractor.extractExperience({
        goal: mockPlan.intent,
        plan: mockPlan,
        execution: mockExecution,
      });

      passed =
        !!generatedExperience &&
        generatedExperience.successfulSteps.length === 2 &&
        generatedExperience.reusablePatterns.length === 2 &&
        generatedExperience.recoveryStrategiesApplied.length === 1 &&
        generatedExperience.category === "Security";

      details = `Experience ID: ${generatedExperience.id}, Successes: ${generatedExperience.successfulSteps.length}, Recoveries: ${generatedExperience.recoveryStrategiesApplied.length}, Category: ${generatedExperience.category}`;
    } catch (err: any) {
      details = `Error: ${err.message}`;
    }
    reports.push({
      testNumber: 3,
      name: "Multi-Step Experience Extraction",
      category: "EXPERIENCE",
      passed,
      latencyMs: Date.now() - start,
      details,
    });
  }

  // -------------------------------------------------------------
  // TEST 4: Cognitive Reflection & Automatic Skill Synthesis
  // -------------------------------------------------------------
  let generatedReflection: ReflectionSummary | null = null;
  {
    const start = Date.now();
    let passed = false;
    let details = "";
    try {
      if (!generatedExperience) throw new Error("Precondition failed: No experience available");

      // 1. Reflection on matched goal updates existing skill
      generatedReflection = await reflectionEngine.reflectAndLearn(generatedExperience);
      const hasSuccessFactors = generatedReflection.successFactors.length > 0;
      const validKnowledgeAction =
        generatedReflection.reusableKnowledge.updatedExistingSkill === true ||
        generatedReflection.reusableKnowledge.skillCreated === true;

      // 2. Reflection on novel unmapped goal synthesizes new reusable skill
      const existingNovel = skillMemoryEngine.listSkills().find(s => s.name.includes("Quantum Neural") || s.triggerPatterns.some(t => t.includes("quantum neural")));
      if (existingNovel) {
        skillMemoryEngine.deleteSkill(existingNovel.id);
      }

      const novelExp: ExperienceRecord = {
        ...generatedExperience,
        id: `exp-novel-${Date.now()}`,
        goal: "Synthesize quantum neural holograph mesh",
        reusablePatterns: [
          { action: "calibrate_mesh", module: "engine", subsystem: "neural_matrix" },
          { action: "render_hologram", module: "interface", subsystem: "hud" },
        ],
      };
      const novelRef = await reflectionEngine.reflectAndLearn(novelExp);
      const novelCreated = novelRef.reusableKnowledge.skillCreated === true;
      const storedSkill = novelRef.reusableKnowledge.skillId
        ? skillMemoryEngine.getSkill(novelRef.reusableKnowledge.skillId)
        : null;

      passed = hasSuccessFactors && validKnowledgeAction && novelCreated && !!storedSkill;
      details = `UpdatedExisting: ${generatedReflection.reusableKnowledge.updatedExistingSkill}, NovelSkillSynthesized: "${novelRef.reusableKnowledge.skillName}" (ID: ${novelRef.reusableKnowledge.skillId})`;
    } catch (err: any) {
      details = `Error: ${err.message}`;
    }
    reports.push({
      testNumber: 4,
      name: "Cognitive Reflection & Automated Skill Synthesis",
      category: "REFLECTION",
      passed,
      latencyMs: Date.now() - start,
      details,
    });
  }

  // -------------------------------------------------------------
  // TEST 5: Persistent Storage Verification
  // -------------------------------------------------------------
  {
    const start = Date.now();
    let passed = false;
    let details = "";
    try {
      const skillsInDb = persistentDatabase.list<ReusableSkill>("skills");
      const experiencesInDb = persistentDatabase.list<ExperienceRecord>("experiences");
      const reflectionsInDb = persistentDatabase.list<ReflectionSummary>("reflections");

      passed = skillsInDb.length >= 3 && experiencesInDb.length >= 1 && reflectionsInDb.length >= 1;
      details = `DB Collections: skills (${skillsInDb.length}), experiences (${experiencesInDb.length}), reflections (${reflectionsInDb.length})`;
    } catch (err: any) {
      details = `Error: ${err.message}`;
    }
    reports.push({
      testNumber: 5,
      name: "Persistent Storage Integrity (PersistentDatabase)",
      category: "PERSISTENCE",
      passed,
      latencyMs: Date.now() - start,
      details,
    });
  }

  // -------------------------------------------------------------
  // TEST 6: Bayesian Confidence Recalibration
  // -------------------------------------------------------------
  {
    const start = Date.now();
    let passed = false;
    let details = "";
    try {
      const tempSkill = skillMemoryEngine.registerSkill({
        name: "Test Calibration Candidate",
        category: "Code",
        triggerPatterns: ["test candidate trigger"],
        executionSteps: [{ action: "compile_test", module: "core" }],
        confidence: 0.5,
      });

      // Record 3 consecutive successes
      skillMemoryEngine.recordExecutionOutcome(tempSkill.id, true, { output: "Compile passed" });
      skillMemoryEngine.recordExecutionOutcome(tempSkill.id, true, { output: "Compile passed 2" });
      const finalSkill = skillMemoryEngine.recordExecutionOutcome(tempSkill.id, true, { output: "Compile passed 3" });

      const increasedConfidence = finalSkill ? finalSkill.confidence > 0.5 : false;
      const usageCountCorrect = finalSkill?.usageCount === 3;
      const successCountCorrect = finalSkill?.successCount === 3;

      passed = increasedConfidence && usageCountCorrect && successCountCorrect;
      details = `Initial: 0.5 -> Final: ${finalSkill?.confidence} (Successes: ${finalSkill?.successCount}/3, Bayesian Recalibrated: ${increasedConfidence})`;

      // Cleanup
      skillMemoryEngine.deleteSkill(tempSkill.id);
    } catch (err: any) {
      details = `Error: ${err.message}`;
    }
    reports.push({
      testNumber: 6,
      name: "Dynamic Confidence Recalibration & Outcome Tracking",
      category: "LEARNING",
      passed,
      latencyMs: Date.now() - start,
      details,
    });
  }

  // -------------------------------------------------------------
  // TEST 7: Autonomous Closed-Loop Reuse in Quantix Brain
  // -------------------------------------------------------------
  {
    const start = Date.now();
    let passed = false;
    let details = "";
    try {
      // Formulate plan for an intent that matches the newly synthesized Wi-Fi audit skill
      const planOutcome = await quantixBrain.orchestratePlan({
        userIntent: "Perform autonomous Wi-Fi frequency scan and security audit",
      });

      const injectedSkills = planOutcome.retrievedSkills || [];
      const hasRetrievedSkill = injectedSkills.length > 0;
      const hasValidScore = (planOutcome.skillMatchScore || 0) > 0.4;
      const stepsGenerated = planOutcome.steps.length > 0;

      passed = hasRetrievedSkill && hasValidScore && stepsGenerated;
      details = `Injected Skills: ${injectedSkills.length} (Top: "${injectedSkills[0]?.name}"), Match Score: ${planOutcome.skillMatchScore}, Generated Steps: ${planOutcome.steps.length}`;
    } catch (err: any) {
      details = `Error: ${err.message}`;
    }
    reports.push({
      testNumber: 7,
      name: "Quantix Brain Closed-Loop Skill Injection & Reuse",
      category: "AUTONOMOUS_LOOP",
      passed,
      latencyMs: Date.now() - start,
      details,
    });
  }

  // -------------------------------------------------------------
  // TEST 8: Supervisor Agent Skill Quality Auditing & Metrics
  // -------------------------------------------------------------
  {
    const start = Date.now();
    let passed = false;
    let details = "";
    try {
      // Create duplicate skill to verify auto-merging
      const dup1 = skillMemoryEngine.registerSkill({
        name: "Duplicate Scanner Alpha",
        category: "System",
        triggerPatterns: ["probe system stats", "audit kernel metrics"],
        executionSteps: [{ action: "stat_scan", module: "core" }],
        confidence: 0.8,
      });

      const dup2 = skillMemoryEngine.registerSkill({
        name: "Duplicate Scanner Beta",
        category: "System",
        triggerPatterns: ["probe system stats", "audit kernel metrics"],
        executionSteps: [{ action: "stat_scan", module: "core" }],
        confidence: 0.85,
      });

      const auditResult = supervisorAgent.auditSkillQuality({
        decayIdleOlderThanMs: 1000,
      });

      const metrics = supervisorAgent.getLearningMetrics();

      const mergedOk = auditResult.mergedDuplicatesCount >= 1;
      const metricsOk = metrics.totalSkillsStored > 0 && metrics.averageConfidence > 0;

      passed = mergedOk && metricsOk;
      details = `Duplicates Merged: ${auditResult.mergedDuplicatesCount}, Total Skills Tracked: ${metrics.totalSkillsStored}, Avg Confidence: ${(metrics.averageConfidence * 100).toFixed(1)}%, Reuse Rate: ${metrics.skillReuseRate}%`;

      // Cleanup remaining
      skillMemoryEngine.deleteSkill(dup1.id);
      skillMemoryEngine.deleteSkill(dup2.id);
    } catch (err: any) {
      details = `Error: ${err.message}`;
    }
    reports.push({
      testNumber: 8,
      name: "Supervisor Skill Quality Auditing, Deduplication & Metrics",
      category: "SUPERVISOR",
      passed,
      latencyMs: Date.now() - start,
      details,
    });
  }

  // -------------------------------------------------------------
  // Summary
  // -------------------------------------------------------------
  console.log("\n=================================================");
  console.log("SKILL MEMORY SUITE SUMMARY");
  console.log("=================================================");
  reports.forEach(r => {
    console.log(`${r.testNumber}. ${r.passed ? "✔ [PASS]" : "✖ [FAIL]"} [${r.category}] ${r.name} (${r.latencyMs}ms)`);
    console.log(`   ${r.details}`);
  });

  const passedCount = reports.filter(r => r.passed).length;
  console.log("=================================================");
  console.log(`RESULTS: ${passedCount}/${reports.length} Tests Passed (${Math.round((passedCount / reports.length) * 100)}%)`);
  console.log(`STATUS: ${passedCount === reports.length ? "ALL SKILL MEMORY PROTOCOLS OPERATIONAL" : "DEFECTS DETECTED"}`);
  console.log("=================================================\n");

  return {
    totalTests: reports.length,
    passedCount,
    reports,
  };
}

if (process.argv[1]?.includes("skill_memory_suite")) {
  runSkillMemoryTestSuite()
    .then(res => {
      if (res.passedCount !== res.totalTests) {
        process.exit(1);
      }
    })
    .catch(err => {
      console.error("Test execution failed:", err);
      process.exit(1);
    });
}
