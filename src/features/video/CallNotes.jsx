import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCheck, MessageCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Field from '../../components/ui/Field.jsx';
import { VIDEO } from '../../config/thresholds.js';
import { useActions } from '../../store/hooks.js';
import { callNumbers, errorText } from './videoText.js';

/**
 * After the call the assigned midwife saves her notes to the appointment record (spec 4.8, 6.1). The 24-hour follow-up chat has opened
 * with the end of the appointment. Once saved the notes read as part of the record.
 */
export default function CallNotes({ call, chatPath, backPath, patientName }) {
  const { t } = useTranslation('video');
  const actions = useActions();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [fieldError, setFieldError] = useState(null);
  const [error, setError] = useState(null);
  const { hours } = callNumbers();

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFieldError(null);
    const result = await actions.save_call_notes(call.appointment.id, { notes: text });
    setBusy(false);
    if (result.ok) return;
    if (result.errors?.notes) setFieldError(result.errors.notes);
    else setError(result.error);
  }

  return (
    <Card className="stack call-panel">
      <h2 className="card__title">{t('ended.title')}</h2>
      <p>{t('ended.bodyMidwife', { name: patientName, hours })}</p>
      {call.notes ? (
        <>
          <div className="call-notes__saved" role="status">
            <CheckCheck size={20} aria-hidden="true" />
            <div>
              <p className="call-notes__title">{t('notes.saved')}</p>
              <p className="card__meta">{t('notes.savedBody')}</p>
            </div>
          </div>
          <p className="call-notes__text">{call.notes}</p>
          {chatPath ? (
            <Link className="btn btn--primary btn--block" to={chatPath}>
              <MessageCircle size={24} aria-hidden="true" />
              {t('closed.chatMidwife', { name: patientName })}
            </Link>
          ) : null}
          <Link className="btn btn--ghost btn--block" to={backPath}>
            {t('closed.back')}
          </Link>
        </>
      ) : (
        <form className="stack" onSubmit={save} noValidate>
          <Field
            multiline
            rows={5}
            label={t('notes.label')}
            hint={t('notes.hint')}
            value={text}
            onChange={(event) => setText(event.target.value)}
            error={fieldError ? t(`error.${fieldError}`, { max: VIDEO.notesMax }) : null}
          />
          {error ? (
            <p className="call-error" role="alert">
              {errorText(t, error)}
            </p>
          ) : null}
          <Button type="submit" block loading={busy}>
            {t('notes.save')}
          </Button>
        </form>
      )}
    </Card>
  );
}
