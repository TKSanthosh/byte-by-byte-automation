const { Logger } = require('../logger');

class StoryHookSpecialist {
  constructor(aiTextService) {
    this.ai = aiTextService;
    this.logger = new Logger('StoryHookSpecialist');
  }

  async generateHooks(topic, research, audience) {
    this.logger.info(`Crafting high-retention curiosity hooks for: "${topic}"`);
    const prompt = `You are a YouTube Shorts Retention Expert and Master Tech Storyteller optimizing Viewed-vs-Swiped-Away (>80%) and >100% loop retention.
Topic: "${topic}"
Audience Questions: ${JSON.stringify(audience.questionsNaturallyAsked)}

RULES FOR HOOKS:
- IMMEDIATE <1.5s PATTERN-INTERRUPT: The very first 5 to 8 spoken words (<1.5 seconds) MUST trigger a scroll-stop using one of:
  1. Contrarian myth-busting ("Stop using X...", "Everything you know about X breaks...")
  2. Production outage stakes ("One missed X just crashed checkout for 40 minutes...")
  3. Concrete X vs Y speed/memory benchmark ("X runs 10x faster than Y—here is the exact reason...")
- EXPLICITLY BANNED SLOW INTROS: NEVER start with "Computing history...", "In this video", "Have you ever wondered", "Hello everyone", "Welcome back", "Today I am going to show you", or "Let's dive into".
- ANTI-OVERPROMISING MANDATE: The hook MUST focus strictly on ONE singular, specific technical problem or mechanism that will be 100% taught and resolved in this Short. NEVER promise a wide multi-topic curriculum.
- Keep each hook crisp and spoken-first (12-18 words max) so it lands in under 5 seconds total.
- Create 4 distinct hook archetypes:
  1. The "Contrarian Myth-Buster" hook (Calls out a costly developer habit or false assumption)
  2. The "Production Outage Stakes" hook (2 AM outage, latency spike, or memory crash)
  3. The "X vs Y Speed Benchmark" hook (Head-to-head latency, memory, or Big-O contrast)
  4. The "Invisible Mechanism" hook (Revealing what the CPU, runtime, or kernel actually does)

Provide a JSON response:
{
  "hooks": [
    { "type": "contrarian_myth", "text": "exact spoken opening sentence (<1.5s pattern-interrupt)", "visualCue": "what viewer sees on screen during this sentence", "curiosityScore": 96 },
    { "type": "production_outage", "text": "exact spoken opening sentence (<1.5s pattern-interrupt)", "visualCue": "what viewer sees on screen during this sentence", "curiosityScore": 95 },
    { "type": "speed_benchmark", "text": "exact spoken opening sentence (<1.5s pattern-interrupt)", "visualCue": "what viewer sees on screen during this sentence", "curiosityScore": 94 },
    { "type": "invisible_mechanism", "text": "exact spoken opening sentence (<1.5s pattern-interrupt)", "visualCue": "what viewer sees on screen during this sentence", "curiosityScore": 93 }
  ],
  "recommendedHookIndex": 0
}
Respond strictly with valid JSON.`;

    try {
      const response = await this.ai.generateText(prompt);
      return this.ai.parseJsonResponse ? this.ai.parseJsonResponse(response) : JSON.parse(response.replace(/^```json/i, '').replace(/```$/, '').trim());
    } catch (err) {
      return {
        hooks: [
          { type: 'production_outage', text: `Stop trusting ${topic} defaults—one silent bottleneck can stall production traffic in milliseconds.`, visualCue: 'Latency graph spiking red with failing request counter', curiosityScore: 95 },
          { type: 'contrarian_myth', text: `Most developers misuse ${topic} in production until memory leaks crash the cluster. Here is the exact fix.`, visualCue: 'Side-by-side failing vs fixed architecture flow', curiosityScore: 93 }
        ],
        recommendedHookIndex: 0
      };
    }
  }
}

module.exports = { StoryHookSpecialist };
