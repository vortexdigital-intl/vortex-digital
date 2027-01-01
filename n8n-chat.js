/* Vortex Digital support chat — official @n8n/chat CDN embed */
import { createChat } from 'https://cdn.jsdelivr.net/npm/@n8n/chat@2.7.4/dist/chat.bundle.es.js';

const chatUrl = 'https://vorafenc.app.n8n.cloud/webhook/7799ff47-cfa6-4a08-a185-d21d9e94b565/chat';

const enhanceAccessibleLauncher = () => {
  const launcher = document.querySelector('.chat-window-toggle');
  if (!launcher || launcher.dataset.vortexAccessible === 'true') return;

  launcher.dataset.vortexAccessible = 'true';
  launcher.setAttribute('role', 'button');
  launcher.setAttribute('tabindex', '0');
  launcher.setAttribute('aria-label', 'Open Vortex Digital support chat');

  launcher.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      launcher.click();
    }
  });
};

const launcherObserver = new MutationObserver(() => {
  if (document.querySelector('.chat-window-toggle')) {
    enhanceAccessibleLauncher();
    launcherObserver.disconnect();
  }
});

launcherObserver.observe(document.body, { childList: true, subtree: true });

createChat({
  webhookUrl: chatUrl,
  mode: 'window',
  loadPreviousSession: true,
  showWelcomeScreen: false,
  defaultLanguage: 'en',
  initialMessages: [
    'Hello! 👋 Welcome to Vortex Digital.',
    'I can help with our services, pricing, project enquiries, and general questions. What would you like to know?'
  ],
  i18n: {
    en: {
      title: 'Vortex Digital Support',
      subtitle: 'How can we help you today?',
      footer: 'Driven By Innovation',
      getStarted: 'Start a conversation',
      inputPlaceholder: 'Type your message...'
    }
  }
});

enhanceAccessibleLauncher();
