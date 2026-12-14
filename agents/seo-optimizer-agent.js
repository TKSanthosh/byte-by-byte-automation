const { Logger } = require('../utils/logger');
const { AITextService } = require('../utils/ai-text-service');
const { getLatestMasterclassInfo } = require('../utils/masterclass-funnel');

class SEOOptimizerAgent {
  constructor(db, credentials) {
    this.db = db;
    this.credentials = credentials;
    this.logger = new Logger('SEOOptimizer');
    this.keywordDatabase = new Map();
    this.aiTextService = new AITextService(credentials?.credentials || credentials || {});
  }

  async initialize() {
    this.logger.info('Initializing SEO Optimizer Agent...');
    await this.loadKeywordDatabase();
    return true;
  }

  async loadKeywordDatabase() {
    try {
      const keywords = await this.db.getKeywordHistory();
      keywords.forEach(kw => {
        this.keywordDatabase.set(kw.keyword, kw.performance);
      });
    } catch (error) {
      this.logger.warn('No keyword history found');
    }
  }

  async optimize(script, strategy = {}) {
    try {
      this.logger.info(`Optimizing SEO for: ${script.title}`);
      strategy.keywords = Array.isArray(strategy.keywords) ? strategy.keywords : (strategy.topic ? [strategy.topic] : ['tech']);
      
      const aiSEO = await this.generateSEOWithAI(script, strategy);
      let title, description, tags;

      if (aiSEO) {
        ({ title, description, tags } = aiSEO);
      } else {
        this.logger.info('Using template SEO optimization');
        // Generate optimized title
        title = await this.optimizeTitle(script.title, strategy);
        
        // Generate description
        description = await this.generateDescription(script, strategy);
        
        // Extract and optimize tags
        tags = await this.generateTags(script, strategy);
      }

      title = String(title || script.title || 'Technical Masterclass').trim();
      description = String(description || '').trim();
      tags = Array.isArray(tags) ? tags.map(t => String(t || '').trim()).filter(Boolean) : [];

      // Keep high-CTR curiosity hook at the front (<= 68 chars) and place series/Shorts tags cleanly at the end
      title = this.buildShortsTitle({
        candidateTitle: title,
        aiTitle: aiSEO?.title,
        scriptTitle: script.title,
        seriesPlan: strategy.seriesPlan
      });

      // Series Alignment: Inject series roadmap, episode numbering, and cliffhanger links in description/tags
      if (strategy.seriesPlan) {
        const sp = strategy.seriesPlan;
        const nextEpNum = (sp.episode % sp.totalEpisodes) + 1;
        const seriesHeader = `⚡ Part ${sp.episode} of the ${sp.seriesName} (${sp.episode}/${sp.totalEpisodes})\n👉 Follow & Subscribe for Episode ${nextEpNum} tomorrow: ${sp.nextTeaser}\n\n`;
        description = `${seriesHeader}${description}`;
        if (sp.language) {
          const seriesTags = [sp.language, `${sp.language}Tutorial`, `${sp.language}Developer`, `${sp.language}Masterclass`].filter(Boolean);
          for (const st of seriesTags) {
            if (!tags.includes(st)) tags.push(st);
          }
        }
      }

      // Funnel Shorts viewers to the latest long-form deep-dive Masterclass if available
      const latestMasterclass = getLatestMasterclassInfo();
      if (latestMasterclass && !description.includes(latestMasterclass.url)) {
        const mcTitle = latestMasterclass.title || latestMasterclass.shortTopic || 'Full Engineering Masterclass';
        description = `${description.trim()}\n\n🎓 Watch the Full Deep-Dive Masterclass (${mcTitle}): ${latestMasterclass.url}`;
      }

      // Generate focused high-intent tech hashtags (3-5 tags)
      const hashtags = await this.generateHashtags(strategy);
      const hashtagsBlock = hashtags.join(' ');
      if (!description.toLowerCase().includes('#shorts')) {
        description = `${description.trim()}\n\n${hashtagsBlock}`;
      }

      const coreTags = [
        'Shorts', 'Tech', 'Programming', 'SoftwareEngineering',
        'ComputerScience', 'SystemDesign', 'Developer', 'Coding'
      ];
      let currentTagLen = tags.reduce((acc, t) => acc + t.length + 1, 0);
      for (const ct of coreTags) {
        if (!tags.includes(ct) && currentTagLen + ct.length + 1 <= 450) {
          tags.push(ct);
          currentTagLen += ct.length + 1;
        }
      }
      
      // Create chapters/timestamps
      const chapters = await this.generateChapters(script);
      
      // Generate end screen elements
      const endScreen = await this.generateEndScreenStrategy();
      
      // Calculate SEO score
      const seoScore = await this.calculateSEOScore(title, description, tags);
      
      const seoData = {
        title,
        description,
        tags,
        hashtags,
        chapters,
        endScreen,
        seoScore,
        metadata: {
          primaryKeyword: strategy.keywords[0],
          secondaryKeywords: strategy.keywords.slice(1, 5),
          targetLength: this.calculateOptimalLength(strategy.contentType),
          language: 'en',
          category: this.selectCategory(strategy)
        },
        createdAt: new Date().toISOString()
      };
      
      // Save to database
      await this.db.saveSEOData(seoData);
      
      this.logger.info(`SEO optimization complete. Score: ${seoScore}/100`);
      return seoData;
    } catch (error) {
      this.logger.error('Failed to optimize SEO:', error);
      throw error;
    }
  }

  stripSeriesPrefix(text = '') {
    return String(text || '').replace(/^\s*\[[^\]]+#\d+\]\s*/i, '').trim();
  }

  truncateAtWordBoundary(text = '', maxLength = 68) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (clean.length <= maxLength) return clean;
    const sliced = clean.slice(0, maxLength);
    const lastSpace = sliced.lastIndexOf(' ');
    return (lastSpace > Math.floor(maxLength * 0.5) ? sliced.slice(0, lastSpace) : sliced).trim();
  }

  isCuriosityTitle(title = '') {
    return /\b(why|stop|how|vs|never|secret|bug|trap|break|breaks|mistake|fail|fails|faster|slower|killed|hidden)\b|[?!]/i.test(title);
  }

  buildShortsTitle({ candidateTitle = '', aiTitle = '', scriptTitle = '', seriesPlan = null } = {}) {
    const cleanAi = this.stripSeriesPrefix(aiTitle).replace(/#shorts/gi, '').replace(/\(Series\s*#\d+\)/gi, '').trim();
    const cleanCandidate = this.stripSeriesPrefix(candidateTitle).replace(/#shorts/gi, '').replace(/\(Series\s*#\d+\)/gi, '').trim();
    const cleanScript = this.stripSeriesPrefix(scriptTitle).replace(/#shorts/gi, '').replace(/\(Series\s*#\d+\)/gi, '').trim();

    let hook = cleanAi || cleanCandidate || cleanScript;
    if (seriesPlan) {
      const hasPunchyTitle = Boolean(cleanAi) || (Boolean(cleanCandidate) && this.isCuriosityTitle(cleanCandidate));
      if (!hasPunchyTitle) {
        hook = cleanCandidate || String(seriesPlan.problemHeadline || seriesPlan.topic || '').trim();
      }
      if (!hook) {
        hook = String(seriesPlan.topic || 'Technical Masterclass').trim();
      }
    }

    hook = this.truncateAtWordBoundary(hook || 'Technical Masterclass', 68);

    const suffixParts = [];
    if (seriesPlan?.episode) {
      suffixParts.push(`(Series #${seriesPlan.episode})`);
    }
    suffixParts.push('#Shorts');

    const suffix = suffixParts.join(' ');
    const maxHookLen = Math.min(68, Math.max(20, 100 - suffix.length - 1));
    const fittedHook = this.truncateAtWordBoundary(hook, maxHookLen);
    return `${fittedHook} ${suffix}`.slice(0, 100).trim();
  }

  async generateSEOWithAI(script, strategy) {
    if (!this.aiTextService.isAvailable()) {
      this.logger.info('Using template SEO optimization because no AI text provider is configured');
      return null;
    }

    const cleanInputTitle = this.stripSeriesPrefix(script.title);
    const prompt = `You are optimizing YouTube Shorts metadata for maximum Viewed-vs-Swiped-Away and click-through rate.
Return only valid JSON with this exact shape:
{
  "title": "High-CTR curiosity-hook Shorts title <= 68 characters (NO [SERIES #N] bracket prefixes, NO #Shorts suffix)",
  "description": "Concise YouTube Shorts description with key takeaway and 3-5 focused hashtags",
  "tags": ["tag"]
}

Video title: ${cleanInputTitle}
Topic: ${strategy.topic}
Angle: ${strategy.angle}
Content type: ${strategy.contentType}
Target audience: ${strategy.targetAudience}
Keywords: ${(strategy.keywords || []).join(', ')}
Rules: Start title with a punchy curiosity hook (e.g. "Why X Breaks at Scale", "Stop Doing X", "X vs Y in 35s"). Never put bracket badges like [JAVA #1] at the front. Keep tags under YouTube's 450 character total guidance. Avoid fabricated statistics and unsupported claims.`;

    try {
      const response = await this.aiTextService.generateText(prompt, {
        maxTokens: 1400,
        temperature: 0.6
      });
      const parsed = this.parseAIJsonResponse(response);
      const tags = this.normalizeAITags(parsed.tags, strategy);

      if (!parsed.title || !parsed.description || tags.length === 0) {
        throw new Error('AI SEO response missing required fields');
      }

      this.logger.info(`Using AI SEO optimization via ${this.aiTextService.providerName}`);
      return {
        title: String(parsed.title).trim().slice(0, 100),
        description: String(parsed.description).trim().slice(0, 5000),
        tags
      };
    } catch (error) {
      this.logger.warn(`AI SEO optimization failed; using template fallback: ${error.message}`);
      return null;
    }
  }

  parseAIJsonResponse(response) {
    return this.aiTextService.parseJsonResponse(response);
  }

  normalizeAITags(tags, strategy) {
    const rawTags = Array.isArray(tags) ? tags : [];
    const fallbackTags = rawTags.length > 0 ? rawTags : strategy.keywords || [];
    const uniqueTags = [];
    let totalLength = 0;

    for (const tag of fallbackTags) {
      const cleaned = String(tag).trim();
      if (!cleaned || uniqueTags.includes(cleaned)) continue;
      if (totalLength + cleaned.length + 1 > 500) break;
      uniqueTags.push(cleaned);
      totalLength += cleaned.length + 1;
    }

    return uniqueTags;
  }
  async optimizeTitle(originalTitle, strategy) {
    // Shorts curiosity hook target: <= 68 characters before (Series #N) #Shorts
    let optimizedTitle = this.stripSeriesPrefix(originalTitle || strategy?.topic || 'Technical Masterclass');

    if (!this.isCuriosityTitle(optimizedTitle) && optimizedTitle.length < 48) {
      optimizedTitle = `Why ${optimizedTitle} Matters at Scale`;
    }

    const primaryKeyword = strategy.keywords?.[0];
    if (primaryKeyword && !optimizedTitle.toLowerCase().includes(primaryKeyword.toLowerCase()) && optimizedTitle.length + primaryKeyword.length + 3 <= 68) {
      optimizedTitle = `${optimizedTitle} (${primaryKeyword})`;
    }

    return this.truncateAtWordBoundary(optimizedTitle, 68);
  }

  titleCase(str) {
    const smallWords = ['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'if', 'in', 'of', 'on', 'or', 'the', 'to', 'via', 'vs'];
    
    return str.split(' ').map((word, index) => {
      if (index === 0 || !smallWords.includes(word.toLowerCase())) {
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      }
      return word.toLowerCase();
    }).join(' ');
  }

  async generateDescription(script, strategy) {
    let description = '';
    const topic = strategy.topic || script.title;

    // Executive Technical Hook
    description += `🚀 ${script.title}\n\n`;
    if (script.hook) {
      const hookText = typeof script.hook === 'string' ? script.hook : (script.hook.text || '');
      if (hookText) description += `${hookText}\n\n`;
    }

    // Video Overview & Architecture Breakdown
    description += `🧠 IN THIS COMPUTER SCIENCE DEEP DIVE:\n`;
    const slides = Array.isArray(script.slides) && script.slides.length > 0 ? script.slides : (script.mainContent?.sections || []);
    if (slides.length > 0) {
      slides.forEach((s, idx) => {
        const title = s.headline || s.title || `Concept ${idx + 1}`;
        const takeaway = s.teacherNarration || s.spokenNarration || '';
        const preview = takeaway ? ` - ${takeaway.slice(0, 95)}...` : '';
        description += `• [0${idx}:00] ${title}${preview}\n`;
      });
      description += '\n';
    }

    // Code & Under The Hood Architecture
    description += `⚙️ UNDER THE HOOD & SYSTEM DESIGN:\n`;
    description += `This engineering walkthrough dissects the mechanics of ${topic}. `;
    description += `We break down the algorithmic complexity, trade-offs, and state management patterns applied in high-scale distributed systems like Amazon DynamoDB, Apache Kafka, and production databases.\n\n`;

    // Staff Engineer Takeaway
    if (script.conclusion) {
      const takeawayText = typeof script.conclusion === 'string' ? script.conclusion : (script.conclusion.finalThought || '');
      if (takeawayText) {
        description += `💡 SENIOR ENGINEER RULE OF THUMB:\n`;
        description += `${takeawayText}\n\n`;
      }
    }

    description += `📌 Save this Short for System Design and Coding Interviews!\n\n`;

    // Focused high-intent developer hashtags (3-5 tags max)
    const hashtags = await this.generateHashtags(strategy);
    description += `${hashtags.join(' ')}\n`;

    return description;
  }

  async generateTags(script, strategy) {
    const tags = new Set();
    
    // Add primary keywords
    strategy.keywords.forEach(keyword => tags.add(keyword));
    
    // Add topic variations
    const topic = strategy.topic.toLowerCase();
    tags.add(topic);
    tags.add(topic.replace(/\s+/g, ''));
    tags.add(topic.replace(/\s+/g, '_'));
    
    // Add content type tags
    const contentTypeTags = {
      'Tutorial': ['how to', 'tutorial', 'guide', 'step by step', 'learn'],
      'Explainer': ['explained', 'what is', 'understanding', 'explanation'],
      'Review': ['review', 'comparison', 'vs', 'best', 'top'],
      'List': ['top 10', 'best', 'list', 'countdown'],
      'Story': ['story', 'journey', 'experience', 'case study']
    };
    
    const typeTags = contentTypeTags[strategy.contentType] || [];
    typeTags.forEach(tag => tags.add(tag));
    
    // Add year tags
    const year = new Date().getFullYear();
    tags.add(year.toString());
    tags.add(`${topic} ${year}`);
    
    // Add niche-specific tags
    const niche = this.identifyNiche(strategy);
    const nicheTags = this.getNicheTags(niche);
    nicheTags.forEach(tag => tags.add(tag));
    
    // Add long-tail keywords
    const longTailKeywords = this.generateLongTailKeywords(strategy);
    longTailKeywords.forEach(keyword => tags.add(keyword));
    
    // Extract tags from script content
    if (script.keywords) {
      script.keywords.forEach(keyword => tags.add(keyword));
    }
    
    // Add channel branding tags
    if (process.env.CHANNEL_NAME) {
      tags.add(process.env.CHANNEL_NAME);
    }
    
    // YouTube allows max 500 characters in tags, prioritize most important
    const tagArray = Array.from(tags);
    const prioritizedTags = this.prioritizeTags(tagArray, strategy);
    
    // Ensure total character count doesn't exceed 500
    let totalLength = 0;
    const finalTags = [];
    
    for (const tag of prioritizedTags) {
      if (totalLength + tag.length + 1 <= 500) {
        finalTags.push(tag);
        totalLength += tag.length + 1; // +1 for comma separator
      }
    }
    
    return finalTags;
  }

  identifyNiche(strategy) {
    const topic = strategy.topic.toLowerCase();
    
    const niches = {
      'technology': ['tech', 'software', 'hardware', 'gadget', 'computer', 'phone', 'app'],
      'gaming': ['game', 'gaming', 'gamer', 'play', 'stream'],
      'education': ['learn', 'study', 'course', 'tutorial', 'education', 'teach'],
      'business': ['business', 'entrepreneur', 'startup', 'money', 'finance', 'invest'],
      'lifestyle': ['life', 'lifestyle', 'daily', 'routine', 'habit'],
      'health': ['health', 'fitness', 'workout', 'diet', 'nutrition', 'wellness'],
      'entertainment': ['fun', 'comedy', 'entertainment', 'funny', 'laugh']
    };
    
    for (const [niche, keywords] of Object.entries(niches)) {
      if (keywords.some(keyword => topic.includes(keyword))) {
        return niche;
      }
    }
    
    return 'general';
  }

  getNicheTags(niche) {
    const nicheTags = {
      'technology': ['tech', 'technology', 'innovation', 'future tech', 'tech news'],
      'gaming': ['gaming', 'gameplay', 'walkthrough', 'lets play', 'game review'],
      'education': ['educational', 'learning', 'study tips', 'online learning', 'edtech'],
      'business': ['business tips', 'entrepreneurship', 'startup', 'business strategy', 'success'],
      'lifestyle': ['lifestyle', 'life hacks', 'daily routine', 'productivity', 'self improvement'],
      'health': ['health tips', 'fitness', 'healthy living', 'wellness', 'nutrition'],
      'entertainment': ['entertainment', 'fun', 'viral', 'trending', 'must watch'],
      'general': ['video', 'youtube', 'content', 'new', 'latest']
    };
    
    return nicheTags[niche] || nicheTags.general;
  }

  generateLongTailKeywords(strategy) {
    const longTailTemplates = [
      `how to ${strategy.topic}`,
      `${strategy.topic} for beginners`,
      `${strategy.topic} tutorial`,
      `best ${strategy.topic}`,
      `${strategy.topic} tips and tricks`,
      `${strategy.topic} step by step`,
      `${strategy.topic} guide ${new Date().getFullYear()}`,
      `${strategy.topic} explained simply`,
      `everything about ${strategy.topic}`,
      `${strategy.topic} mistakes to avoid`
    ];
    
    return longTailTemplates.slice(0, 5);
  }

  prioritizeTags(tags, strategy) {
    // Score and sort tags by importance
    const scoredTags = tags.map(tag => {
      let score = 0;
      
      // Primary keyword gets highest score
      if (tag === strategy.keywords[0]) score += 10;
      
      // Other strategy keywords
      if (strategy.keywords.includes(tag)) score += 5;
      
      // Contains topic
      if (tag.includes(strategy.topic.toLowerCase())) score += 3;
      
      // Long-tail keywords
      if (tag.split(' ').length > 2) score += 2;
      
      // Current year
      if (tag.includes(new Date().getFullYear().toString())) score += 1;
      
      return { tag, score };
    });
    
    // Sort by score descending
    scoredTags.sort((a, b) => b.score - a.score);
    
    return scoredTags.map(item => item.tag);
  }

  async generateHashtags(strategy = {}) {
    const rawTopic = String(strategy.topic || 'ComputerScience')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 25);
    const rawLang = String(strategy.seriesPlan?.language || '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 20);
    const keywordTags = (Array.isArray(strategy.keywords) ? strategy.keywords : [])
      .map(k => String(k || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 25))
      .filter(k => k.length >= 2);

    const candidates = [
      '#Shorts',
      '#Tech',
      '#Programming',
      rawLang ? `#${rawLang}` : null,
      rawTopic ? `#${rawTopic}` : null,
      ...keywordTags.map(k => `#${k}`),
      '#SoftwareEngineering',
      '#Coding'
    ].filter(Boolean);

    const focused = [];
    const seen = new Set();
    for (const tag of candidates) {
      const key = tag.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      focused.push(tag);
      if (focused.length >= 5) break;
    }
    return focused;
  }

  async generateChapters(script) {
    const chapters = [];
    let currentTime = 0;
    
    // Introduction
    chapters.push({
      time: '00:00',
      title: 'Introduction',
      seconds: 0
    });
    
    currentTime = 20; // Intro duration
    
    // Main content chapters
    if (script.mainContent && script.mainContent.sections) {
      script.mainContent.sections.forEach(section => {
        const minutes = Math.floor(currentTime / 60);
        const seconds = currentTime % 60;
        const timeString = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        
        chapters.push({
          time: timeString,
          title: section.title || 'Section',
          seconds: currentTime
        });
        
        currentTime += section.duration || 60;
      });
    }
    
    // Conclusion
    const conclusionMinutes = Math.floor(currentTime / 60);
    const conclusionSeconds = currentTime % 60;
    chapters.push({
      time: `${conclusionMinutes.toString().padStart(2, '0')}:${conclusionSeconds.toString().padStart(2, '0')}`,
      title: 'Conclusion & Next Steps',
      seconds: currentTime
    });
    
    return chapters;
  }

  async generateEndScreenStrategy() {
    return {
      elements: [
        {
          type: 'video',
          position: 'left',
          title: 'Recommended Video',
          duration: 20
        },
        {
          type: 'playlist',
          position: 'right',
          title: 'Watch More',
          duration: 20
        },
        {
          type: 'subscribe',
          position: 'center-bottom',
          duration: 20
        }
      ],
      startTime: -20, // 20 seconds before end
      template: 'standard'
    };
  }

  async calculateSEOScore(title = '', description = '', tags = []) {
    let score = 0;
    title = String(title || '');
    description = String(description || '');
    tags = Array.isArray(tags) ? tags.map(t => String(t || '').trim()).filter(Boolean) : [];
    
    // Title scoring (30 points max)
    if (title.length >= 60 && title.length <= 70) score += 10;
    else if (title.length >= 50 && title.length <= 100) score += 5;
    
    if (/\d/.test(title)) score += 5; // Contains number
    if (/[A-Z]/.test(title)) score += 5; // Proper capitalization
    if (title.includes(new Date().getFullYear().toString())) score += 5; // Current year
    if (['how', 'what', 'why', 'best', 'top'].some(word => title.toLowerCase().includes(word))) score += 5;
    
    // Description scoring (40 points max)
    if (description.length >= 200) score += 10;
    if (description.length >= 500) score += 10;
    if (description.includes('TIMESTAMPS')) score += 5;
    if (description.includes('http')) score += 5; // Contains links
    if (description.split('\n').length > 10) score += 5; // Well formatted
    if (tags[0] && description.substring(0, 125).includes(tags[0])) score += 5; // Primary keyword in first 125 chars
    
    // Tags scoring (30 points max)
    if (tags.length >= 10) score += 10;
    if (tags.length >= 15) score += 5;
    if (tags.some(tag => tag && String(tag).split(' ').length > 2)) score += 5; // Long-tail keywords
    if (tags.join('').length <= 500) score += 5; // Within character limit
    if (new Set(tags).size === tags.length) score += 5; // No duplicates
    
    return Math.min(100, score);
  }

  calculateOptimalLength(contentType) {
    const optimalLengths = {
      'Tutorial': '10-15 minutes',
      'Explainer': '5-10 minutes',
      'Review': '8-12 minutes',
      'List': '8-15 minutes',
      'Story': '10-20 minutes'
    };
    
    return optimalLengths[contentType] || '8-12 minutes';
  }

  selectCategory(strategy) {
    const categories = {
      'technology': 28, // Science & Technology
      'gaming': 20, // Gaming
      'education': 27, // Education
      'business': 27, // Education (closest match)
      'lifestyle': 22, // People & Blogs
      'health': 26, // Howto & Style
      'entertainment': 24 // Entertainment
    };
    
    const niche = this.identifyNiche(strategy);
    return categories[niche] || 22; // Default to People & Blogs
  }
}

module.exports = { SEOOptimizerAgent };