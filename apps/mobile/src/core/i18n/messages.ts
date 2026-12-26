/**
 * Authoritative English (`en`) baseline string catalog for SoulMate mobile (MOB-048).
 *
 * Additional approved locales (e.g. Tamil `ta`, Sinhala `si`, or RTL locales)
 * can be registered without modifying screen components.
 */
export const EN_MESSAGES = {
  'brand.name': 'SoulMate',
  'brand.tagline': 'Beyond Messages.',
  'brand.emblemLabel': 'SoulMate emblem',
  'brand.subtitle': 'Privacy-first real-time communication by NovaGen Technology.',
  'bootstrap.sectionLabel': 'MOBILE FOUNDATION BOOTSTRAP',
  'bootstrap.variant': 'Variant: {variant}',
  'common.tryAgain': 'Try again',
  'common.cancel': 'Cancel',
  'common.retry': 'Retry',
  'common.loading': 'Loading…',
  'common.offline': 'Offline — messages will send when reconnected',
  'error.genericTitle': 'Something went wrong',
  'error.genericBody': 'Please try again. If this keeps happening, restart SoulMate.',
  'nav.tab.chats': 'Chats',
  'nav.tab.calls': 'Calls',
  'nav.tab.contacts': 'Contacts',
  'nav.tab.settings': 'Settings',
  'shell.lock.title': 'SoulMate is locked',
  'shell.lock.message': 'Unlock to access your conversations and settings.',
  'shell.lock.unlock': 'Unlock',
  'shell.public.getStarted': 'Get started',
  'shell.onboarding.title': 'Private by design',
  'shell.onboarding.message': 'Connect through SoulMate once authentication is enabled.',
  'shell.chats.title': 'Chats',
  'shell.chats.message': 'No conversations yet. Messaging integration arrives in later milestones.',
  'shell.chat.title': 'Conversation',
  'shell.chat.message': 'Thread {conversationId}',
  'shell.chat.back': 'Back to chats',
  'shell.calls.title': 'Calls',
  'shell.calls.message': 'Call history and calling arrive in later milestones.',
  'shell.contacts.title': 'Contacts',
  'shell.contacts.message': 'Private contact discovery arrives in later milestones.',
  'shell.settings.title': 'Settings',
  'shell.settings.message': 'Account, privacy, and device settings arrive in later milestones.',
} as const;

export type MessageKey = keyof typeof EN_MESSAGES;
export type MessageCatalog = Record<MessageKey, string>;
