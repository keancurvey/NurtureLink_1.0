import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, MessageCircle, Phone, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SosShortcut from '../../components/alerts/SosShortcut.jsx';
import { usePresenterActions } from '../../components/presenter/presenterRegistry.jsx';
import { HELE_FILLS } from '../../components/presenter/fillData.js';
import { useTypingFill } from '../../components/presenter/useTypingFill.js';
import Banner from '../../components/ui/Banner.jsx';
import Composer from '../../components/ui/Composer.jsx';
import HeleAvatar from '../../components/ui/HeleAvatar.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import { HELE } from '../../config/thresholds.js';
import { formatTime } from '../../lib/format.js';
import { useActions, useStoreState, useViewer } from '../../store/hooks.js';
import { callTargetOf, heleThreadOf, threadsOf } from '../../store/selectors.js';
import { telHref } from '../alerts/text.js';

const AREAS = ['pregnancy', 'app'];

/** The buttons under a reply: her barangay team's chat, a booking, and for a danger sign the call to the barangay (PAT-A-04, PAT-A-05). */
function Handoff({ kind, chatPath, call, withSos }) {
  const { t } = useTranslation('hele');
  if (kind === 'none') return null;
  return (
    <div className="hele-handoff">
      {kind === 'urgent' && withSos ? <SosShortcut /> : null}
      {kind === 'urgent' && call ? (
        <a className="btn btn--secondary btn--block" href={telHref(call.contact_no)}>
          <Phone size={24} aria-hidden="true" />
          {t('handoff.call', { name: call.name })}
        </a>
      ) : null}
      {chatPath ? (
        <Link className={`btn btn--block ${kind === 'urgent' ? 'btn--primary' : 'btn--secondary'}`} to={chatPath}>
          <MessageCircle size={24} aria-hidden="true" />
          {t('handoff.chat')}
        </Link>
      ) : null}
      {kind === 'both' ? (
        <Link className="btn btn--secondary btn--block" to="/patient/consult/book">
          <CalendarPlus size={24} aria-hidden="true" />
          {t('handoff.book')}
        </Link>
      ) : null}
    </div>
  );
}

/** Hele AI (PAT-A-01 to PAT-A-06): common pregnancy questions and help with the app, in English, Filipino or both mixed. Route: /patient/hele. */
export default function HeleScreen() {
  const { t, i18n } = useTranslation('hele');
  const state = useStoreState();
  const viewer = useViewer();
  const actions = useActions();
  const fill = useTypingFill();
  const lang = i18n.language === 'fil' ? 'fil' : 'en';

  const [area, setArea] = useState(AREAS[0]);
  const [showAll, setShowAll] = useState(false);
  const [text, setText] = useState('');
  const [pending, setPending] = useState(null);
  const [error, setError] = useState(null);
  const endRef = useRef(null);

  const messages = useMemo(() => heleThreadOf(state, viewer), [state, viewer]);
  const chips = useMemo(() => actions.hele_faq(area, lang), [actions, area, lang]);
  const shown = showAll ? chips : chips.slice(0, HELE.chipsShown);
  const chatPath = useMemo(() => {
    const barangay = threadsOf(state, viewer).find((thread) => thread.conversation.kind === 'barangay');
    return barangay ? `/patient/consult/chat/${barangay.conversation.id}` : '/patient/consult';
  }, [state, viewer]);
  const call = useMemo(() => callTargetOf(state, viewer), [state, viewer]);
  const offline = state.meta.connection === 'offline';
  const lastUrgent = [...messages].reverse().find((message) => message.handoff === 'urgent')?.id ?? null;
  const busy = pending !== null;

  // The conversation takes the whole page, with the message box above the tab bar.
  useEffect(() => {
    document.documentElement.dataset.chat = 'true';
    return () => {
      delete document.documentElement.dataset.chat;
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [messages.length, pending]);

  const ask = useCallback(
    async (question) => {
      const clean = String(question ?? '').trim();
      if (!clean || busy) return;
      setError(null);
      setPending(clean);
      setText('');
      const result = await actions.hele_chat({ text: clean, lang });
      setPending(null);
      if (!result.ok) {
        setText(clean);
        setError(t(`error.${result.error}`));
      }
    },
    [actions, busy, lang, t],
  );

  // The gear's fills: a question typed into the box, for her to send.
  const typeQuestion = useCallback((entry) => fill([{ set: setText, value: entry[lang] }]), [fill, lang]);
  usePresenterActions([
    { id: 'fill-hele-common', labelKey: 'presenter:fill.heleCommon', onSelect: () => typeQuestion(HELE_FILLS.common) },
    { id: 'fill-hele-app', labelKey: 'presenter:fill.heleApp', onSelect: () => typeQuestion(HELE_FILLS.app) },
    { id: 'fill-hele-danger', labelKey: 'presenter:fill.heleDanger', onSelect: () => typeQuestion(HELE_FILLS.danger) },
  ]);

  const tabs = AREAS.map((id) => ({ id, label: t(`areas.${id}`) }));
  return (
    <section className="chat hele">
      <header className="chat__header">
        <HeleAvatar size="lg" alt="" />
        <div className="chat__heading">
          <h1 className="chat__title">{t('title')}</h1>
          <p className="card__meta">{t('subtitle')}</p>
        </div>
      </header>

      <p className="hele__guidance">{t('guidance')}</p>
      {offline ? <Banner status="info">{t('offline')}</Banner> : null}

      <div className="hele__chips">
        <Tabs items={tabs} value={area} onChange={(id) => { setArea(id); setShowAll(false); }} label={t('areas.label')} />
        <ul className="hele__chiplist" aria-label={t('chips.label')}>
          {shown.map((chip) => (
            <li key={chip.id}>
              <button type="button" className="chip" disabled={busy} onClick={() => ask(chip.question)}>
                {chip.question}
              </button>
            </li>
          ))}
          {chips.length > HELE.chipsShown ? (
            <li>
              <button type="button" className="chip chip--more" aria-expanded={showAll} onClick={() => setShowAll((value) => !value)}>
                {showAll ? t('chips.less') : t('chips.more')}
              </button>
            </li>
          ) : null}
        </ul>
      </div>

      <div className="hele__thread" role="log" aria-label={t('thread')} aria-live="polite">
        {messages.length === 0 && !pending ? (
          <div className="hele__intro">
            <HeleAvatar size="lg" alt="" />
            <p>{t('intro')}</p>
          </div>
        ) : null}
        <ol className="chat__messages">
          {messages.map((message) => {
            const mine = message.role === 'user';
            const urgent = message.kind === 'danger';
            return (
              <li key={message.id} className={`bubble-row bubble-row--${mine ? 'mine' : 'theirs'}`}>
                {!mine ? <HeleAvatar size="sm" alt="" /> : null}
                <div className={`bubble bubble--${mine ? 'mine' : 'theirs'}${urgent ? ' bubble--urgent' : ''}`}>
                  {!mine ? (
                    <p className="bubble__sender">
                      {urgent ? <TriangleAlert size={16} aria-hidden="true" /> : null}
                      {t('name')}
                    </p>
                  ) : null}
                  <p className="bubble__body">{message.text}</p>
                  <p className="bubble__meta">
                    <time dateTime={new Date(message.created_at).toISOString()}>{formatTime(message.created_at, lang)}</time>
                  </p>
                  {!mine ? <Handoff kind={message.handoff} chatPath={chatPath} call={call} withSos={message.id === lastUrgent} /> : null}
                </div>
              </li>
            );
          })}
          {pending ? (
            <>
              <li className="bubble-row bubble-row--mine">
                <div className="bubble bubble--mine">
                  <p className="bubble__body">{pending}</p>
                </div>
              </li>
              <li className="bubble-row bubble-row--theirs">
                <HeleAvatar size="sm" alt="" />
                <div className="bubble bubble--theirs" role="status" aria-label={t('typing')}>
                  <span className="hele__dots" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                </div>
              </li>
            </>
          ) : null}
        </ol>
        <div ref={endRef} />
      </div>

      <Composer
        value={text}
        onChange={setText}
        onSend={() => ask(text)}
        busy={busy}
        error={error}
        attachable={false}
        labels={{ label: t('composer.label'), placeholder: t('composer.placeholder'), send: t('composer.send') }}
      />
    </section>
  );
}
