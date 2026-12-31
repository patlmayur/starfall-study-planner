"use client";

import React, { useContext, useEffect, useRef, useState } from 'react';
import { Mic, Play, Square, Volume2, VolumeX, X, CheckCircle2, AlertCircle, Send } from 'lucide-react';
import { ThemeContext } from './ThemeContext';

const SECTIONS = [
  { tab: 'overview', names: ['dashboard', 'overview', 'home dashboard', 'academic dashboard', 'workspace'] },
  { tab: 'planner', names: ['planner', 'ai planner', 'study planner', 'ai study architect', 'study architect', 'schedule', 'builder'] },
  { tab: 'analyzer', names: ['pdf analyzer', 'analyzer', 'pdf', 'material intelligence', 'analyze pdf', 'analyze resume', 'analyze notes', 'resume'] },
  { tab: 'quiz', names: ['quiz', 'quiz engine', 'dynamic quiz engine', 'proctored quiz', 'test', 'exam'] },
  { tab: 'doubts', names: ['chat', 'neuro chat', 'doubts', 'ask a doubt', 'neuro chat tutor', 'tutor', 'ai tutor', 'assistant'] },
  { tab: 'analytics', names: ['analytics', 'statistics', 'progress analytics', 'score predictor'] },
  { tab: 'notes', names: ['notes', 'handwritten notes', 'handwriting'] },
  { tab: 'live', names: ['live study room', 'study room', 'live room', 'live study', 'video room', 'live skill sessions'] },
  { tab: 'timer', names: ['focus timer', 'timer', 'pomodoro', 'deep work timer', 'focus mode'] }
];

const HOME_ANCHORS = [
  { id: 'features', names: ['features', 'feature folder', 'book', 'folder'] },
  { id: 'results', names: ['results', 'stats', 'metrics'] },
  { id: 'voices', names: ['reviews', 'voices', 'testimonials', 'what students say'] },
  { id: 'pricing', names: ['pricing', 'plans'] },
  { id: 'faq', names: ['faq', 'questions'] },
  { id: 'ecosystem', names: ['ecosystem', 'orbit', 'galaxy'] }
];

const normalize = (value) => String(value || '')
  .toLowerCase()
  .replace(/[^a-z0-9 ]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const normalizeTarget = (value) => normalize(value)
  .replace(/\b(the|my|please|field|input|box|button|tab|page|section|called|named)\b/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

export default function VoiceAssistant({ onNavigate, onHome }) {
  const { isDark, toggleDark } = useContext(ThemeContext);
  const [isOpen, setIsOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isInterpreting, setIsInterpreting] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [statusKind, setStatusKind] = useState('ready'); // ready | listening | working | success | error
  const [feedback, setFeedback] = useState('Ready — click Start and speak');
  const [recentCommands, setRecentCommands] = useState([]);
  const [speechLanguage, setSpeechLanguage] = useState('en-IN');
  const [speakReplies, setSpeakReplies] = useState(false);

  const recognitionRef = useRef(null);
  const keepListeningRef = useRef(false);
  const pendingActionRef = useRef(null);
  const executeRef = useRef(null);

  useEffect(() => () => {
    keepListeningRef.current = false;
    recognitionRef.current?.abort();
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
  }, []);

  const addHistory = (spoken, resultText, ok = true) => {
    const clean = String(spoken || '').trim();
    if (!clean) return;
    setRecentCommands((prev) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, spoken: clean, resultText, ok },
      ...prev.filter((item) => item.spoken.toLowerCase() !== clean.toLowerCase())
    ].slice(0, 4));
  };

  const respond = (message, kind = 'success', spokenForHistory = null) => {
    setStatusKind(kind);
    setFeedback(message);
    if (spokenForHistory) {
      addHistory(spokenForHistory, message, kind !== 'error');
    }
    if (speakReplies && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(message));
    }
  };

  const visible = (element) => element && element.getClientRects().length > 0
    && window.getComputedStyle(element).visibility !== 'hidden';

  const getControlName = (element) => {
    const labels = Array.from(element.labels || []).map((label) => label.innerText).join(' ');
    return element.getAttribute('aria-label')
      || labels
      || element.getAttribute('placeholder')
      || element.getAttribute('name')
      || element.id
      || '';
  };

  const setFieldValue = (element, value) => {
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value')?.set;
    if (setter) setter.call(element, value);
    else element.value = value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    element.focus();
  };

  const findNamedElement = (elements, name, getName) => {
    const target = normalizeTarget(name);
    if (!target) return {};
    const candidates = Array.from(elements)
      .filter((element) => visible(element) && !element.disabled)
      .map((element) => ({ element, name: normalizeTarget(getName(element)) }))
      .filter((item) => item.name);

    const exact = candidates.filter((item) => item.name === target);
    if (exact.length === 1) return { element: exact[0].element };

    const matches = candidates.filter((item) => item.name.includes(target) || target.includes(item.name));
    if (matches.length === 1) return { element: matches[0].element };
    if (exact.length > 1 || matches.length > 1) return { ambiguous: true, element: (exact[0] || matches[0]).element };

    const targetWords = target.split(' ').filter((word) => word.length > 1);
    const scored = candidates.map((item) => {
      const itemWords = item.name.split(' ').filter((word) => word.length > 1);
      const overlap = targetWords.filter((word) => itemWords.includes(word)).length;
      return {
        element: item.element,
        score: targetWords.length && itemWords.length
          ? (overlap / targetWords.length) * 0.8 + (overlap / itemWords.length) * 0.2
          : 0
      };
    }).filter((item) => item.score >= 0.5).sort((a, b) => b.score - a.score);

    if (scored.length === 1 || (scored.length > 1 && scored[0].score > scored[1].score)) {
      return { element: scored[0].element };
    }
    if (scored.length > 1) return { ambiguous: true, element: scored[0].element };
    return {};
  };

  const findTextField = (fieldName) => {
    const inputs = Array.from(document.querySelectorAll('input:not([type="hidden"]):not([type="file"]):not([data-voice-box="true"]), textarea:not([data-voice-box="true"])'))
      .filter((el) => visible(el) && !el.disabled && el.type !== 'password');

    if (!fieldName) {
      return inputs.length === 1 ? { element: inputs[0] } : (inputs[0] ? { element: inputs[0] } : {});
    }

    const res = findNamedElement(inputs, fieldName, getControlName);
    if (res.element) return res;

    // Smart aliases when placeholder doesn't literally repeat the spoken field name
    const t = normalizeTarget(fieldName);
    if (/\b(topic|subject|notes|prompt|query|question|search|message)\b/.test(t) && inputs.length > 0) {
      const textInput = inputs.find((el) => el.tagName === 'TEXTAREA' || el.type === 'text' || el.type === 'search');
      if (textInput) return { element: textInput };
    }
    if (/\b(days|duration)\b/.test(t)) {
      const numInput = inputs.find((el) => el.type === 'number' && /day/i.test(getControlName(el)));
      if (numInput) return { element: numInput };
    }
    if (/\b(hours|time)\b/.test(t)) {
      const hrInput = inputs.find((el) => el.type === 'number' && /hour/i.test(getControlName(el)));
      if (hrInput) return { element: hrInput };
    }
    return {};
  };

  const interpretWithAI = async (commandText, displayTranscript = commandText) => {
    setIsInterpreting(true);
    setStatusKind('working');
    setFeedback('Interpreting your command…');

    const fieldLabels = Array.from(document.querySelectorAll(
      'input:not([type="hidden"]):not([type="password"]):not([type="file"]):not([data-voice-box="true"]), textarea:not([data-voice-box="true"]), select'
    ))
      .filter(visible)
      .map(getControlName)
      .filter(Boolean)
      .slice(0, 40);

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'interpretVoiceCommand',
          prompt: commandText.slice(0, 480),
          context: {
            sections: SECTIONS.flatMap((section) => section.names),
            fieldLabels
          }
        })
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || result.error || 'AI command interpretation failed.');
      }

      const target = typeof result.target === 'string' ? result.target.trim() : '';
      const value = typeof result.value === 'string' ? result.value.trim() : '';
      const commandByIntent = {
        navigate: target ? `open ${target}` : '',
        click: target ? `click ${target}` : '',
        fill: target && value ? `type ${value} into ${target}` : '',
        select: target && value ? `select ${value} in ${target}` : '',
        scroll: ['up', 'down', 'top', 'bottom'].includes(result.direction)
          ? `scroll ${result.direction === 'top' || result.direction === 'bottom' ? `to ${result.direction}` : result.direction}`
          : '',
        home: 'home',
        help: 'help'
      };
      const interpretedCommand = commandByIntent[result.intent];
      if (!interpretedCommand) {
        respond(`Could not match “${displayTranscript}”. Say “help” for examples.`, 'error', displayTranscript);
        return;
      }
      executeCommand(interpretedCommand, false, displayTranscript);
    } catch (error) {
      respond(error.message || 'Could not interpret that command.', 'error', displayTranscript);
    } finally {
      setIsInterpreting(false);
    }
  };

  const executeCommand = (spoken, allowAi = true, displayTranscript = spoken) => {
    const cleanUtterance = String(spoken || '')
      .replace(/^(?:(?:(?:hey|hello|hi|ok|okay)\s+)?(?:starfall(?:\s+study)?|assistant|jarvis|agent)[,\s]+)+/i, '')
      .replace(/^(?:(?:please\s+)|(?:(?:can|could|would|will)\s+(?:you|i)\s+)|(?:i\s+(?:want|need)\s+(?:you\s+)?to\s+)|(?:i\s+would\s+like\s+to\s+))+/i, '')
      .replace(/\b(?:please|for me|right now)\b[.!?]*$/i, '')
      .trim();
    const command = normalize(cleanUtterance);
    setTranscript(displayTranscript);
    setInterimTranscript('');

    if (!command) {
      respond('Did not catch that — please speak again.', 'error');
      return;
    }

    // Stop listening command
    if (/^(stop listening|stop voice|turn off mic|mute mic|sleep)$/.test(command)) {
      keepListeningRef.current = false;
      recognitionRef.current?.stop();
      setIsListening(false);
      respond('Stopped listening.', 'ready', displayTranscript);
      return;
    }

    if (/^(close|hide|minimize)\s*(?:voice|agent|assistant|window)?$/.test(command)) {
      keepListeningRef.current = false;
      recognitionRef.current?.stop();
      setIsListening(false);
      setIsOpen(false);
      return;
    }

    if (command === 'help' || command === 'what can i say' || command === 'commands') {
      respond('Try “Open AI Planner”, “Fill topic as Java”, “Open Quiz”, “Dark mode”, or “Ask AI what is C++”.', 'success', displayTranscript);
      return;
    }

    if (command === 'cancel') {
      pendingActionRef.current = null;
      respond('Cancelled pending action.', 'ready', displayTranscript);
      return;
    }

    if (command === 'confirm' && pendingActionRef.current) {
      const action = pendingActionRef.current;
      pendingActionRef.current = null;
      if (action.isConnected && !action.disabled) {
        action.click();
        respond('Confirmed and executed.', 'success', displayTranscript);
      } else {
        respond('That control is no longer available.', 'error', displayTranscript);
      }
      return;
    }

    // Theme switching
    if (/^(?:switch to |turn on |enable )?(dark mode|light mode|toggle theme|switch theme|change theme)$/.test(command)) {
      const wantDark = command.includes('dark') ? true : command.includes('light') ? false : !isDark;
      if (wantDark !== isDark) toggleDark();
      respond(`Switched to ${wantDark ? 'dark' : 'light'} mode.`, 'success', displayTranscript);
      return;
    }

    // Home / Back
    if (/^(?:go (?:back )?(?:to )?)?(?:home|home page|landing page)$/.test(command)) {
      pendingActionRef.current = null;
      onHome();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      respond('Returned to the home page.', 'success', displayTranscript);
      return;
    }

    // Scrolling
    if (command === 'go to top' || command === 'scroll to top' || command === 'scroll top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      respond('Scrolled to the top.', 'success', displayTranscript);
      return;
    }
    if (command === 'go to bottom' || command === 'scroll to bottom' || command === 'scroll bottom') {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
      respond('Scrolled to the bottom.', 'success', displayTranscript);
      return;
    }
    if (command === 'scroll down' || command === 'scroll up') {
      window.scrollBy({
        top: command === 'scroll down' ? window.innerHeight * 0.75 : -window.innerHeight * 0.75,
        behavior: 'smooth'
      });
      respond(command === 'scroll down' ? 'Scrolled down.' : 'Scrolled up.', 'success', displayTranscript);
      return;
    }

    // Ask AI tutor directly from anywhere: "ask ai what is recursion" / "explain binary search"
    const askAiMatch = cleanUtterance.match(/^(?:ask\s+(?:ai|tutor|neuro\s*chat)|explain|solve(?:\s+doubt)?)\s+(.+)$/i);
    if (askAiMatch) {
      const queryText = askAiMatch[1].trim();
      onNavigate('doubts');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => {
        const chatBox = document.querySelector('textarea:not([data-voice-box="true"])');
        if (chatBox) {
          setFieldValue(chatBox, queryText);
          const sendBtn = Array.from(document.querySelectorAll('button')).find((b) => visible(b) && /\bsend\b/i.test(b.innerText));
          if (sendBtn && !sendBtn.disabled) sendBtn.click();
        }
      }, 250);
      respond(`Asked Neuro-Chat: “${queryText}”`, 'success', displayTranscript);
      return;
    }

    // Quiz shortcuts while quiz is open
    if (/^(?:next|next question)$/.test(command)) {
      const btn = findNamedElement(document.querySelectorAll('button'), 'next', (el) => el.innerText);
      if (btn.element) {
        btn.element.click();
        respond('Moved to next question.', 'success', displayTranscript);
        return;
      }
    }
    if (/^(?:prev|previous|previous question|back question)$/.test(command)) {
      const btn = findNamedElement(document.querySelectorAll('button'), 'prev', (el) => el.innerText);
      if (btn.element) {
        btn.element.click();
        respond('Moved to previous question.', 'success', displayTranscript);
        return;
      }
    }
    const optMatch = command.match(/^(?:select|choose|pick|option|answer)\s+(?:option\s+)?([1-4abcd])$/);
    if (optMatch) {
      const map = { '1': 0, a: 0, '2': 1, b: 1, '3': 2, c: 2, '4': 3, d: 3 };
      const idx = map[optMatch[1]];
      const optionBtns = Array.from(document.querySelectorAll('#quiz button')).filter(
        (b) => visible(b) && !/prev|next|submit|fullscreen|understand|start/i.test(b.innerText) && b.innerText.trim().length > 1
      );
      if (optionBtns[idx]) {
        optionBtns[idx].click();
        respond(`Selected option ${optMatch[1].toUpperCase()}.`, 'success', displayTranscript);
        return;
      }
    }

    // Home section scroll commands ("go to features", "show pricing", "open faq")
    const anchorReq = command.match(/^(?:go to|scroll to|show|open)\s+(.+)$/);
    if (anchorReq) {
      const dest = normalizeTarget(anchorReq[1]);
      const anchor = HOME_ANCHORS.find((a) => a.names.some((n) => dest === n || dest.includes(n)));
      const targetEl = anchor ? document.getElementById(anchor.id) : null;
      if (targetEl && visible(targetEl)) {
        targetEl.scrollIntoView({ behavior: 'smooth' });
        respond(`Scrolled to ${anchor.id}.`, 'success', displayTranscript);
        return;
      }
    }

    // Navigation across all 9 modules
    const navigationRequest = command.match(/^(?:go(?: to)?|navigate to|switch to|open|show(?: me)?|take me to|bring up|visit|launch)\s+(.+)$/);
    if (navigationRequest) {
      const destination = normalizeTarget(navigationRequest[1])
        .replace(/^(?:feature|tool|section)\s+(?:called\s+)?/, '')
        .replace(/\s+(page|tab|section)$/, '');
      const matchingSections = SECTIONS.filter((item) => item.names.some((name) => (
        destination === name || destination.startsWith(`${name} `) || name.startsWith(`${destination} `) || destination.includes(name)
      )));
      const exactSection = matchingSections.find((item) => item.names.includes(destination));
      const section = exactSection || (matchingSections.length === 1 ? matchingSections[0] : null);
      if (section) {
        pendingActionRef.current = null;
        onNavigate(section.tab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        respond(`Opened ${section.names[0]}.`, 'success', displayTranscript);
        return;
      }
    }

    const directSection = SECTIONS.find((item) => item.names.includes(command));
    if (directSection) {
      pendingActionRef.current = null;
      onNavigate(directSection.tab);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      respond(`Opened ${directSection.names[0]}.`, 'success', displayTranscript);
      return;
    }

    // Form filling: "fill my topic as Java" | "fill name with Srushti" | "set days to 7" | "type biology into topic"
    const fillAsMatch = cleanUtterance.match(/^(?:fill|set|change|update|enter)\s+(?:(?:my|the)\s+)?(.+?)\s+(?:as|to|with|is)\s+(.+)$/i);
    const typeIntoMatch = cleanUtterance.match(/^(?:type|enter|fill|write|put)\s+(.+?)\s+(?:into|in|on)\s+(?:(?:the|my)\s+)?(.+)$/i);

    if (fillAsMatch || typeIntoMatch) {
      const fieldName = fillAsMatch ? fillAsMatch[1].trim() : typeIntoMatch[2].trim();
      const value = fillAsMatch ? fillAsMatch[2].trim() : typeIntoMatch[1].trim();
      const result = findTextField(fieldName);

      if (!result.element) {
        if (allowAi) {
          void interpretWithAI(cleanUtterance, spoken);
          return;
        }
        respond(`Could not find a visible field for “${fieldName}”.`, 'error', displayTranscript);
      } else {
        setFieldValue(result.element, value);
        respond(`Filled ${fieldName} as “${value}”.`, 'success', displayTranscript);
      }
      return;
    }

    // Quick "type <value>" into the primary visible input
    const quickTypeMatch = cleanUtterance.match(/^(?:type|write)\s+(.+)$/i);
    if (quickTypeMatch) {
      const result = findTextField('');
      if (result.element) {
        setFieldValue(result.element, quickTypeMatch[1].trim());
        respond(`Entered “${quickTypeMatch[1].trim()}”.`, 'success', displayTranscript);
        return;
      }
    }

    // Select dropdown options
    const selectRequest = command.match(/^select\s+(.+)\s+in\s+(.+)$/);
    if (selectRequest) {
      const optionName = selectRequest[1];
      const fieldName = selectRequest[2];
      const result = findNamedElement(document.querySelectorAll('select'), fieldName, getControlName);
      if (!result.element) {
        if (allowAi) {
          void interpretWithAI(cleanUtterance, spoken);
          return;
        }
        respond(`Could not find menu “${fieldName}”.`, 'error', displayTranscript);
      } else {
        const options = Array.from(result.element.options);
        const optionMatches = options.filter((option) => normalize(option.text) === optionName || normalize(option.text).includes(optionName));
        if (optionMatches.length !== 1) {
          respond(optionMatches.length ? 'More than one option matched.' : `Could not find ${optionName} in that menu.`, 'error', displayTranscript);
        } else {
          result.element.value = optionMatches[0].value;
          result.element.dispatchEvent(new Event('change', { bubbles: true }));
          respond(`Selected ${optionMatches[0].text}.`, 'success', displayTranscript);
        }
      }
      return;
    }

    // Click buttons / links / triggers
    const clickRequest = command.match(/^(?:click|press|activate|open|show(?: me)?|tap|hit)\s+(.+)$/);
    const directActionRequest = command.match(/^(?:start|begin|launch|create|make|save|submit|generate|analyze|export|download|schedule|join|leave|end|turn on|turn off|pause|reset|browse)\s+(.+)$/);
    if (clickRequest || directActionRequest) {
      const targetName = clickRequest ? clickRequest[1] : command;
      const result = findNamedElement(
        document.querySelectorAll('button:not([data-voice-control="true"]), a[href], [role="button"], summary, input[type="submit"], input[type="button"], input[type="reset"]'),
        targetName,
        (element) => element.innerText
          || element.getAttribute('aria-label')
          || Array.from(element.labels || []).map((label) => label.innerText).join(' ')
          || element.getAttribute('title')
          || element.value
          || ''
      );

      if (!result.element) {
        if (allowAi) {
          void interpretWithAI(cleanUtterance, spoken);
          return;
        }
        respond(`No matching control found for “${targetName}”.`, 'error', displayTranscript);
      } else if (/\b(delete|remove|reset|clear|submit|finish|end|leave|sign out|log out)\b/.test(normalize(targetName))) {
        pendingActionRef.current = result.element;
        respond(`Say “confirm” to ${targetName}, or “cancel”.`, 'working', displayTranscript);
      } else {
        result.element.click();
        respond(`Activated ${targetName}.`, 'success', displayTranscript);
      }
      return;
    }

    if (allowAi) {
      void interpretWithAI(cleanUtterance, spoken);
      return;
    }
    respond(`Could not match “${spoken}”. Say “help” for examples.`, 'error', displayTranscript);
  };

  executeRef.current = executeCommand;

  const stopListening = () => {
    keepListeningRef.current = false;
    recognitionRef.current?.stop();
    setIsListening(false);
    setInterimTranscript('');
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
    setStatusKind('ready');
    setFeedback('Ready — click Start and speak');
  };

  const startListening = () => {
    if (isListening) return;

    if (!window.isSecureContext) {
      respond('Voice commands need localhost or HTTPS.', 'error');
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      respond('Speech recognition requires Chrome or Edge. You can still type a command below.', 'error');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = speechLanguage;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let interim = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const chunk = event.results[index][0]?.transcript || '';
        if (event.results[index].isFinal) {
          setInterimTranscript('');
          executeRef.current?.(chunk);
        } else {
          interim += chunk;
        }
      }
      if (interim.trim()) setInterimTranscript(interim.trim());
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        keepListeningRef.current = false;
        setIsListening(false);
        respond('Microphone access denied. Allow mic permission in browser settings.', 'error');
      } else if (event.error === 'network') {
        keepListeningRef.current = false;
        setIsListening(false);
        respond('Speech service unreachable — check internet or type a command below.', 'error');
      } else if (event.error === 'audio-capture') {
        keepListeningRef.current = false;
        setIsListening(false);
        respond('No microphone detected. Check your mic settings.', 'error');
      } else if (event.error === 'language-not-supported') {
        keepListeningRef.current = false;
        setIsListening(false);
        respond('Selected language is not supported by your browser.', 'error');
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        keepListeningRef.current = false;
        setIsListening(false);
        respond(`Voice stopped (${event.error}). Try again.`, 'error');
      }
    };

    recognition.onend = () => {
      if (!keepListeningRef.current) {
        setIsListening(false);
        return;
      }
      window.setTimeout(() => {
        if (!keepListeningRef.current) return;
        try {
          recognition.start();
        } catch {
          keepListeningRef.current = false;
          setIsListening(false);
          setStatusKind('ready');
          setFeedback('Ready — click Start and speak');
        }
      }, 280);
    };

    recognitionRef.current = recognition;
    try {
      keepListeningRef.current = true;
      recognition.start();
      setTranscript('');
      setInterimTranscript('');
      setIsListening(true);
      setStatusKind('listening');
      setFeedback('Listening… speak your command');
    } catch (error) {
      keepListeningRef.current = false;
      setIsListening(false);
      respond(error.message || 'Could not start voice recognition.', 'error');
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!transcript.trim()) return;
    executeCommand(transcript.trim());
  };

  const statusDotClass = statusKind === 'listening'
    ? 'bg-emerald-400 animate-pulse shadow-[0_0_10px_#34d399]'
    : statusKind === 'working'
      ? 'bg-amber-400 animate-pulse'
      : statusKind === 'error'
        ? 'bg-rose-500'
        : statusKind === 'success'
          ? 'bg-violet-400'
          : 'bg-slate-500';

  const displayBoxValue = interimTranscript || transcript;

  return (
    <div className="fixed bottom-5 right-5 z-[110] flex flex-col items-end font-sans">
      {isOpen && (
        <section
          aria-label="AI Voice Agent"
          className="mb-3 w-[min(22.5rem,calc(100vw-2rem))] rounded-2xl border border-purple-400/25 bg-[#0e0a1a]/95 backdrop-blur-xl text-white shadow-[0_24px_60px_rgba(12,4,30,0.85)] overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-200"
        >
          {/* Gradient Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 bg-gradient-to-r from-[#431c85] via-[#5321a6] to-[#3c167a] border-b border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-lg leading-none" aria-hidden="true">🤖</span>
              <h2 className="text-sm font-bold tracking-tight text-white truncate">AI Voice Agent</h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-voice-control="true"
                onClick={() => setSpeechLanguage((lang) => (lang === 'en-IN' ? 'en-US' : 'en-IN'))}
                title="Switch recognition language"
                className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[10px] font-semibold tracking-wider text-purple-100 transition-colors"
              >
                {speechLanguage === 'en-IN' ? 'EN-IN' : 'EN-US'}
              </button>
              <button
                type="button"
                data-voice-control="true"
                onClick={() => {
                  const next = !speakReplies;
                  setSpeakReplies(next);
                  if (!next && typeof window !== 'undefined') window.speechSynthesis?.cancel();
                }}
                title={speakReplies ? 'Mute voice replies' : 'Speak replies aloud'}
                aria-label={speakReplies ? 'Mute voice replies' : 'Speak replies aloud'}
                className="p-1.5 rounded-lg text-purple-100/80 hover:bg-white/15 hover:text-white transition-colors"
              >
                {speakReplies ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                data-voice-control="true"
                onClick={() => setIsOpen(false)}
                aria-label="Close voice assistant"
                className="p-1.5 rounded-lg text-purple-100/80 hover:bg-white/15 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-4 space-y-3.5">
            {/* Status Row */}
            <div className="flex items-center gap-2.5 text-sm font-medium text-slate-100" role="status" aria-live="polite">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${statusDotClass}`} />
              <span className="truncate">{feedback}</span>
            </div>

            {/* Spoken / Editable Command Box */}
            <form onSubmit={handleManualSubmit} className="relative">
              <input
                type="text"
                data-voice-box="true"
                value={displayBoxValue}
                onChange={(e) => {
                  setInterimTranscript('');
                  setTranscript(e.target.value);
                }}
                placeholder="Your spoken words appear here..."
                className="w-full rounded-xl border border-white/10 bg-black/45 px-3.5 py-2.5 pr-9 text-sm text-slate-200 placeholder:italic placeholder:text-slate-500 outline-none focus:border-purple-400/60"
              />
              {displayBoxValue && (
                <button
                  type="submit"
                  data-voice-control="true"
                  title="Run command"
                  aria-label="Run command"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-purple-300 hover:bg-purple-500/20 hover:text-white transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            {/* Recent Commands */}
            <div>
              <p className="text-xs font-semibold text-slate-400 mb-1.5">Recent Commands</p>
              {recentCommands.length === 0 ? (
                <p className="text-[11px] text-slate-500 italic">No commands run yet.</p>
              ) : (
                <ul className="space-y-1 max-h-24 overflow-y-auto custom-scrollbar pr-1">
                  {recentCommands.map((item) => (
                    <li
                      key={item.id}
                      onClick={() => executeCommand(item.spoken)}
                      title={item.resultText}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] px-2.5 py-1.5 text-xs cursor-pointer transition-colors"
                    >
                      <span className="flex items-center gap-1.5 min-w-0 truncate text-slate-200">
                        {item.ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        )}
                        <span className="truncate">“{item.spoken}”</span>
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0 max-w-[9rem] truncate">{item.resultText}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Start / Stop Controls */}
            <div className="grid grid-cols-2 gap-2.5 pt-0.5">
              <button
                type="button"
                data-voice-control="true"
                onClick={startListening}
                disabled={isListening || isInterpreting}
                className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-white transition-all shadow-lg ${
                  isListening
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-500 shadow-emerald-900/40'
                    : 'bg-gradient-to-r from-[#7c3aed] to-[#a855f7] hover:brightness-110 shadow-purple-900/50'
                } disabled:opacity-75`}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {isListening ? 'Listening...' : 'Start Listening'}
              </button>

              <button
                type="button"
                data-voice-control="true"
                onClick={stopListening}
                disabled={!isListening && !isInterpreting}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#231426] hover:bg-[#331a38] disabled:opacity-45 disabled:cursor-not-allowed px-3 py-2.5 text-sm font-semibold text-slate-200 transition-colors"
              >
                <Square className="w-3 h-3 fill-current" />
                Stop
              </button>
            </div>

            {/* Try Examples Footer */}
            <div className="text-center text-[11px] leading-relaxed text-slate-400 pt-0.5">
              <span>Try: </span>
              {[
                'Open AI Planner',
                'Fill topic as Java',
                'Start quiz'
              ].map((sample, idx) => (
                <React.Fragment key={sample}>
                  {idx > 0 && <span className="mx-1">·</span>}
                  <button
                    type="button"
                    data-voice-control="true"
                    onClick={() => executeCommand(sample)}
                    className="text-slate-300 hover:text-purple-300 underline decoration-dotted underline-offset-2 transition-colors"
                  >
                    “{sample}”
                  </button>
                </React.Fragment>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Floating Purple Mic Button */}
      <button
        type="button"
        data-voice-control="true"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? 'Close AI Voice Agent' : 'Open AI Voice Agent'}
        aria-expanded={isOpen}
        className={`relative flex flex-col items-center justify-center w-16 h-16 rounded-full text-white shadow-[0_12px_32px_rgba(124,58,237,0.55)] transition-all duration-200 hover:scale-105 active:scale-95 bg-gradient-to-br from-[#8b5cf6] via-[#7c3aed] to-[#6d28d9] border border-purple-300/30 ${
          isListening ? 'ring-4 ring-emerald-400/50 animate-pulse' : ''
        }`}
      >
        <Mic className="w-5 h-5" />
        <span className="text-[11px] font-semibold leading-tight mt-0.5">Voice</span>
      </button>
    </div>
  );
}
