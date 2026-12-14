const { Logger } = require('../logger');

class FinalScriptEditor {
  constructor(aiTextService) {
    this.ai = aiTextService;
    this.logger = new Logger('FinalScriptEditor');
  }

  async generateCandidates(topic, research, audience, hooks, isLongForm) {
    this.logger.info(`Generating distinct candidate script architectures for: "${topic}"`);
    
    // Candidate A: Problem/Solution & Architectural Flow
    // Candidate B: Technical Deep-Dive & Internals First
    const prompt = `You are a Master Script Architect and Passionate Tech Educator.
Create TWO distinct candidate scripts for topic: "${topic}" (Format: ${isLongForm ? '8-12 Min Structured Engineering Deep-Dive' : 'High-Velocity 32-42 Second Viral YouTube Short (strictly 32 to 42 seconds duration, 85-105 words total narration across 4 rapid-fire chapters)'}).

PEDAGOGICAL & DURATION CONSTRAINTS:
1. ${isLongForm
    ? 'STRUCTURED DEEP-DIVE DURATION: Target 8-12 minutes (~1,200-1,800 words total) with concrete benchmarks, failure modes, and code walkthroughs.'
    : 'STRICT SHORTS DURATION: Total spoken narration across all 4 chapters MUST be between 85 and 105 words (~32 to 42 seconds at ~150 wpm, ~21-26 words per chapter). Keep pacing razor-sharp for >100% average percentage viewed!'}
2. IMMEDIATE <1.5s PATTERN-INTERRUPT HOOK: Chapter 1 MUST open in under 1.5 seconds with a contrarian myth-buster, production outage stakes, or X vs Y speed benchmark. EXPLICITLY BANNED intros: "Computing history...", "In this video", "Have you ever wondered", "Welcome back", "Today we will".
3. ANTI-OVERPROMISING & 100% RESOLUTION: Focus ONLY on ONE singular technical problem and resolve it completely with code and mental model by Chapter 4.
4. HUMAN TEACHER VOICE: Energetic, conversational, zero slide-reading, zero repetition or filler greetings.
5. SEAMLESS LOOP + CRISP SUBSCRIBE PAYOFF (CHAPTER 4): Chapter 4 MUST combine a single crisp Subscribe payoff tied directly to the next episode with an open-ended loop lead-in that phonetically connects right back into Chapter 1's opening hook.

Candidate A Approach: "Problem/Solution & Architectural Journey" (Begins with a real production outage or benchmark bottleneck, visualizes the flow, solves it).
Candidate B Approach: "Under-The-Hood Visual Deep-Dive" (Begins with a contrarian myth or invisible mechanism, traces internal state machines and memory, concludes with mastery).

Research Core Concepts: ${JSON.stringify(research.coreConcepts)}
Audience Progression: ${JSON.stringify(audience.progressiveStages?.map(s => s.goal) || [])}
Recommended Hook: ${hooks.hooks?.[0]?.text || ''}

Provide a JSON response:
{
  "candidateA": {
    "approach": "problem_solution_architecture",
    "title": "High-CTR curiosity Shorts title (<= 60 chars, no [BADGE #N] brackets)",
    "hook": "${hooks.hooks?.[0]?.text || ''}",
    "sections": [
      { "title": "Chapter 1: The Pattern-Interrupt Bottleneck", "content": ["Immediate <1.5s hook + production stakes... (${isLongForm ? '250-350' : '21-25'} words)"], "duration": ${isLongForm ? 90 : 8} },
      { "title": "Chapter 2: The Mental Model", "content": ["Spoken teacher explanation with analogy... (${isLongForm ? '300-400' : '21-26'} words)"], "duration": ${isLongForm ? 120 : 9} },
      { "title": "Chapter 3: Code Walkthrough", "content": ["Spoken line-by-line code fix... (${isLongForm ? '350-450' : '21-26'} words)"], "duration": ${isLongForm ? 150 : 9} },
      { "title": "Chapter 4: Loop Lead-In & Next Episode Payoff", "content": ["Senior takeaway + crisp Subscribe payoff for next episode + seamless loop back to Chapter 1... (${isLongForm ? '250-350' : '21-26'} words)"], "duration": ${isLongForm ? 120 : 10} }
    ],
    "funFact": "${research.interestingFacts?.[0] || 'Sub-millisecond production optimization insight'}",
    "conclusion": "Key takeaway recap providing complete pedagogical closure",
    "cta": "Subscribe for tomorrow's next episode"
  },
  "candidateB": {
    "approach": "under_the_hood_internals",
    "title": "Alternative High-CTR Curiosity Title (<= 60 chars, no [BADGE #N] brackets)",
    "hook": "${hooks.hooks?.[1]?.text || hooks.hooks?.[0]?.text || ''}",
    "sections": [
      { "title": "Chapter 1: The Contrarian Hook", "content": ["Immediate <1.5s contrarian or benchmark hook... (${isLongForm ? '250-350' : '21-25'} words)"], "duration": ${isLongForm ? 90 : 8} },
      { "title": "Chapter 2: Memory & State Machines", "content": ["Spoken teacher explanation with analogy... (${isLongForm ? '300-400' : '21-26'} words)"], "duration": ${isLongForm ? 120 : 9} },
      { "title": "Chapter 3: Step-by-Step Implementation", "content": ["Spoken line-by-line code fix... (${isLongForm ? '350-450' : '21-26'} words)"], "duration": ${isLongForm ? 150 : 9} },
      { "title": "Chapter 4: Loop Lead-In & Next Episode Payoff", "content": ["Senior takeaway + crisp Subscribe payoff for next episode + seamless loop back to Chapter 1... (${isLongForm ? '250-350' : '21-26'} words)"], "duration": ${isLongForm ? 120 : 10} }
    ],
    "funFact": "${research.interestingFacts?.[0] || 'Sub-millisecond production optimization insight'}",
    "conclusion": "Mastery recap providing complete pedagogical closure",
    "cta": "Subscribe so you do not miss tomorrow's next episode"
  }
}
Respond strictly with valid JSON.`;

    try {
      const response = await this.ai.generateText(prompt);
      return this.ai.parseJsonResponse ? this.ai.parseJsonResponse(response) : JSON.parse(response.replace(/^```json/i, '').replace(/```$/, '').trim());
    } catch (err) {
      const fallbackHook = hooks.hooks?.[0]?.text || `Stop trusting ${topic} defaults—one silent bottleneck can stall production traffic and crash your server in milliseconds.`;
      return {
        candidateA: {
          approach: 'problem_solution_architecture',
          title: `Why ${topic} Breaks at Scale`.slice(0, 60),
          hook: fallbackHook,
          sections: [
            {
              title: 'Chapter 1: The Production Trap',
              content: [
                `${fallbackHook} Most teams ship it straight to production without checking under load.`
              ],
              duration: isLongForm ? 120 : 8
            },
            {
              title: 'Chapter 2: Under The Hood',
              content: [
                `Here is why it fails: naive ${topic} code passes local tests, then stalls under real concurrency when shared state and CPU cache lines collide.`
              ],
              duration: isLongForm ? 180 : 9
            },
            {
              title: 'Chapter 3: The Production Fix',
              content: [
                `Instead of blocking the hot path, isolate state transitions and verify bounds early so tail latency stays flat even during massive traffic spikes.`
              ],
              duration: isLongForm ? 240 : 9
            },
            {
              title: 'Chapter 4: Senior Rule & Next Episode',
              content: [
                `Design around predictable invariants first—subscribe for tomorrow's next episode because skipping this single check is usually why you have to...`
              ],
              duration: isLongForm ? 180 : 10
            }
          ],
          funFact: research.interestingFacts?.[0] || 'Engineered for sub-millisecond memory efficiency',
          conclusion: 'Design around predictable state boundaries and latency spikes vanish.',
          cta: 'Subscribe for tomorrow\'s next episode.'
        }
      };
    }
  }

  synthesize(candidate, visualPlan, refactoredData) {
    const finalSections = (refactoredData?.sections || candidate.sections || []).map((sec, idx) => {
      const visual = visualPlan?.[idx] || {};
      const contentList = Array.isArray(sec.content) ? sec.content : [sec.content || ''];
      return {
        title: sec.title,
        content: contentList,
        spokenNarration: sec.spokenNarration || contentList.join(' '),
        duration: sec.duration || 45,
        visual: {
          type: visual.visualType || 'flow_diagram',
          description: visual.visualDescription || 'Visual concept illustration',
          diagramLayout: visual.diagramLayout || null,
          headline: visual.onScreenHeadline || sec.title,
          codeSnippet: visual.codeSnippet || null
        }
      };
    });

    const slides = finalSections.map((sec, idx) => ({
      slideNumber: idx + 1,
      headline: sec.visual?.headline || sec.title,
      bulletPoints: Array.isArray(sec.content)
        ? sec.content.slice(0, 3).map(s => String(s).replace(/^[-*•\d.]+\s*/, '').trim()).filter(Boolean)
        : [String(sec.content || '')],
      codeSnippet: sec.visual?.codeSnippet || '',
      teacherNarration: sec.spokenNarration || (Array.isArray(sec.content) ? sec.content.join(' ') : String(sec.content || ''))
    }));

    return {
      title: refactoredData?.title || candidate.title,
      hook: refactoredData?.hook || candidate.hook,
      sections: finalSections,
      slides,
      funFact: refactoredData?.funFact || candidate.funFact,
      conclusion: refactoredData?.conclusion || candidate.conclusion,
      callToAction: refactoredData?.cta || candidate.cta,
      duration: finalSections.reduce((acc, s) => acc + (s.duration || 45), 0)
    };
  }
}

module.exports = { FinalScriptEditor };
