import { buildSageSystemPrompt } from '../systemPrompt.mjs';
import { formatCitationLabel, selectCitedSources } from '../citations.mjs';
import {
  DEFAULT_GEMINI_MODEL,
  generateGeminiTeacherReply,
} from './geminiTeacherAdapter.mjs';
import {
  DEFAULT_OPENROUTER_MODEL,
  generateOpenRouterTeacherReply,
} from './openRouterTeacherAdapter.mjs';

const PLACEHOLDER_KEYS = new Set([
  '',
  'your_server_side_gemini_api_key_here',
  'your_server_side_openrouter_api_key_here',
]);

function isRealApiKey(rawKey) {
  const key = (rawKey || '').trim();
  return key.length > 0 && !PLACEHOLDER_KEYS.has(key);
}

/**
 * Generates a clearly-labelled local demo response when AI_PROVIDER=demo.
 * Uses consented document excerpts locally when provided and cites matching pages.
 * Never sends any data over the network.
 */
function generateLocalDemoReply({
  messages,
  mode,
  language,
  context,
  documentExcerpts = [],
  noRelevantPassageFound = false,
}) {
  const lastUserMsg =
    [...messages].reverse().find((m) => m.role === 'user')?.content?.trim() ??
    '';
  const lower = lastUserMsg.toLowerCase();
  const topicLabel = context?.topic || 'this concept';
  const subjectLabel = context?.subject || 'your coursework';

  const langPrefix =
    language === 'हिंदी'
      ? '[Local Demo · हिंदी चयनित] '
      : language === 'ગુજરાતી'
        ? '[Local Demo · ગુજરાતી પસંદ કરેલ] '
        : '[Local Demo] ';

  let body = '';
  let citations = [];

  if (Array.isArray(documentExcerpts) && documentExcerpts.length > 0) {
    const primary = documentExcerpts[0];
    const citeLabel = formatCitationLabel(primary);
    const snippet = primary.text.replace(/\s+/g, ' ').trim().slice(0, 220);

    if (mode === 'socratic') {
      body = `From your consented study material ${citeLabel}: "${snippet}${primary.text.length > 220 ? '...' : ''}"\n\nBefore I summarize the whole answer, how does that idea connect to your question? Share your thought and we will check it together.`;
    } else if (mode === 'quiz') {
      body = `Based on ${citeLabel} ("${snippet.slice(0, 140)}..."), here is a quick check-in question:\n\nCan you explain in one or two sentences what this passage states and why it matters here?`;
    } else {
      body = `Based on your consented Study Locker excerpt ${citeLabel}:\n\n"${snippet}${primary.text.length > 220 ? '...' : ''}"\n\nReview this passage step by step and let me know which detail you want to break down further.`;
    }

    citations = selectCitedSources(body, documentExcerpts);
  } else if (noRelevantPassageFound) {
    body = `No supporting passage matching "${lastUserMsg.slice(0, 70)}${lastUserMsg.length > 70 ? '...' : ''}" was found in your selected Study Locker documents. Try asking with keywords from your notes, or verify that the topic appears on an indexed page.`;
  } else if (mode === 'socratic') {
    body = `Let's work through "${lastUserMsg.slice(0, 80)}${lastUserMsg.length > 80 ? '...' : ''}" step by step together. Before I give the full answer, what do you think happens first in ${topicLabel}? Take your best guess—mistakes are completely welcome here.`;
  } else if (mode === 'quiz') {
    if (lower.includes('python') || subjectLabel.toLowerCase().includes('python')) {
      body = `Here is a quick **Python** check-in question for you:\n\nSuppose we run:\n\n\`\`\`python\nnums = [2, 4, 6]\nnums.append(8)\nprint(len(nums))\n\`\`\`\n\nWhat number will \`print(len(nums))\` output, and why? Reply with your answer and we will check it together.`;
    } else if (lower.includes('bio') || subjectLabel.toLowerCase().includes('biology')) {
      body = `Here is a quick **Biology** quiz question on **${topicLabel}**:\n\nWhen a living cell is placed in pure distilled water, does water move **into** or **out of** the cell during osmosis, and why? Share your reasoning and we will review it together.`;
    } else if (lower.includes('account') || subjectLabel.toLowerCase().includes('account')) {
      body = `Here is a quick **Accounting** quiz question:\n\nIf a business buys $400 of office supplies for cash, which account is debited and which account is credited? Share your entry and we will verify it together.`;
    } else if (lower.includes('pointer') || lower.includes('&x') || lower.includes('*ptr')) {
      body = `Here is a quick ${subjectLabel} check-in question for you:\n\nIf you write \`int x = 10; int *p = &x;\`, what does \`*p\` read—the value \`10\` or the address of \`x\`? Reply with your reasoning and we will verify it together.`;
    } else {
      body = `Here is a quick ${subjectLabel} check-in question on **${topicLabel}**:\n\nIn one or two sentences, how would you apply "${lastUserMsg.slice(0, 70)}${lastUserMsg.length > 70 ? '...' : ''}" to a small concrete example? Share your answer and we will check it together.`;
    }
  } else if (
    (lower.includes('loop') || lower.includes('for') || lower.includes('while')) &&
    (lower.includes('python') || subjectLabel.toLowerCase().includes('python'))
  ) {
    body = `In **Python**, loops repeat a block of code cleanly without manual counter boilerplate:\n\n\`\`\`python\nfor step in range(1, 6):\n    print("Step", step)\n\`\`\`\n\n- **\`for\` loops** iterate directly over sequences (lists, strings, or \`range()\`).\n- **\`while\` loops** keep running while a condition stays \`True\`.\n\nTry modifying the \`range\` bounds and ask if you want a \`while\`-loop practice exercise!`;
  } else if (lower.includes('python') && (lower.includes('plan') || lower.includes('day') || lower.includes('roadmap'))) {
    body = `Here is a starter **7-day Python basics plan**:\n\n- **Day 1–2:** Variables, data types, \`print()\`, input, and arithmetic\n- **Day 3–4:** \`if / elif / else\` conditions and \`for\` / \`while\` loops\n- **Day 5:** Strings, lists, dictionaries, and indexing\n- **Day 6:** Writing reusable functions with parameters and \`return\`\n- **Day 7:** Build a small number-guessing or calculator mini-script`;
  } else if (lower.includes('pointer') || lower.includes('&x') || lower.includes('*ptr')) {
    body = `That is a great question to revisit. Think of memory like numbered lockers: \`&x\` gives the locker number (address) where \`x\` lives, while \`*ptr\` opens the locker stored inside \`ptr\` to read or update its value. Try tracing a 2-line example in your notebook to lock it in.`;
  } else {
    body = `Thank you for asking about "${lastUserMsg.slice(0, 80)}${lastUserMsg.length > 80 ? '...' : ''}". In ${subjectLabel} (${topicLabel}), start by identifying the inputs, the rule or formula connecting them, and one small concrete example you can trace by hand.`;
  }

  return {
    reply: `${langPrefix}${body}\n\n(Note: This is a local demo preview because AI_PROVIDER is set to Safe Demo Mode. Your message stayed on this device.)`,
    citations,
    groundedUsed: citations.length > 0,
    noRelevantPassageFound:
      Boolean(noRelevantPassageFound) && citations.length === 0,
  };
}

/**
 * Safe non-secret status summary for UI indicators.
 */
export function getTeacherProviderStatus() {
  const configuredProvider = (process.env.AI_PROVIDER || 'demo')
    .trim()
    .toLowerCase();

  if (configuredProvider === 'gemini') {
    const configuredModel =
      (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() ||
      DEFAULT_GEMINI_MODEL;
    const configured = isRealApiKey(process.env.GEMINI_API_KEY);
    return {
      provider: 'gemini',
      configured,
      ready: configured,
      model: configuredModel,
      isDemo: false,
    };
  }

  if (configuredProvider === 'openrouter') {
    const configuredModel =
      (process.env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL).trim() ||
      DEFAULT_OPENROUTER_MODEL;
    const configured = isRealApiKey(process.env.OPENROUTER_API_KEY);
    return {
      provider: 'openrouter',
      configured,
      ready: configured,
      model: configuredModel,
      isDemo: false,
    };
  }

  if (configuredProvider === 'demo' || configuredProvider === '') {
    return {
      provider: 'local-demo',
      configured: true,
      ready: true,
      model: 'local-demo',
      isDemo: true,
    };
  }

  return {
    provider: configuredProvider,
    configured: false,
    ready: false,
    model: 'unconfigured',
    isDemo: false,
  };
}

/**
 * Modular provider dispatcher.
 * Reads server-side env vars only; AI_PROVIDER=demo runs local Safe Demo Mode,
 * while AI_PROVIDER=gemini or AI_PROVIDER=openrouter calls the configured provider
 * and never silently fakes a live reply.
 */
export async function getTeacherReply(payload, options = {}) {
  const configuredProvider = (process.env.AI_PROVIDER || 'demo')
    .trim()
    .toLowerCase();
  const systemPrompt = buildSageSystemPrompt(payload);

  if (configuredProvider === 'demo' || configuredProvider === '') {
    await new Promise((resolve) => setTimeout(resolve, 180));
    const demoResult = generateLocalDemoReply(payload);
    return {
      reply: demoResult.reply,
      mode: payload.mode,
      language: payload.language,
      provider: 'local-demo',
      model: 'local-demo',
      isDemo: true,
      systemPromptPrepared: systemPrompt.length > 0,
      citations: demoResult.citations,
      groundedUsed: demoResult.groundedUsed,
      noRelevantPassageFound: demoResult.noRelevantPassageFound,
      notice:
        'Safe Demo Mode active: AI_PROVIDER=demo runs locally and sends no data outside this device.',
    };
  }

  if (configuredProvider === 'gemini') {
    const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!isRealApiKey(geminiKey)) {
      const missingKeyErr = new Error(
        'AI_PROVIDER is set to gemini, but GEMINI_API_KEY is missing in .env / .env.local. Add your server-side key or set AI_PROVIDER=demo for Safe Demo Mode.'
      );
      missingKeyErr.statusCode = 401;
      missingKeyErr.code = 'GEMINI_API_KEY_MISSING';
      throw missingKeyErr;
    }

    const configuredModel =
      (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() ||
      DEFAULT_GEMINI_MODEL;

    return generateGeminiTeacherReply(payload, {
      apiKey: geminiKey,
      model: configuredModel,
      systemPrompt,
      createClient: options.createClient,
    });
  }

  if (configuredProvider === 'openrouter') {
    const openRouterKey = (process.env.OPENROUTER_API_KEY || '').trim();
    if (!isRealApiKey(openRouterKey)) {
      const missingKeyErr = new Error(
        'AI_PROVIDER is set to openrouter, but OPENROUTER_API_KEY is missing in server environment variables. Add your server-side key or set AI_PROVIDER=demo for Safe Demo Mode.'
      );
      missingKeyErr.statusCode = 401;
      missingKeyErr.code = 'OPENROUTER_API_KEY_MISSING';
      throw missingKeyErr;
    }

    const configuredModel =
      (process.env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL).trim() ||
      DEFAULT_OPENROUTER_MODEL;

    return generateOpenRouterTeacherReply(payload, {
      apiKey: openRouterKey,
      model: configuredModel,
      systemPrompt,
      fetchImpl: options.fetchImpl,
      timeoutMs: options.timeoutMs,
    });
  }

  const error = new Error(
    `Provider "${configuredProvider}" is not supported. Use AI_PROVIDER=demo, AI_PROVIDER=gemini, or AI_PROVIDER=openrouter.`
  );
  error.statusCode = 400;
  error.code = 'UNSUPPORTED_PROVIDER';
  throw error;
}
