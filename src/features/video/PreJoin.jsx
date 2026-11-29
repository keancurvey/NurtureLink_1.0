import { Mic, MicOff, SignalHigh, SignalLow, Video, VideoOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Banner from '../../components/ui/Banner.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Toggle from '../../components/ui/Toggle.jsx';
import Tile from './Tile.jsx';
import { errorText } from './videoText.js';

/** The connection of the person in the call: an icon and words, never colour alone (VID-04). */
export function NetworkIndicator({ quality }) {
  const { t } = useTranslation('video');
  const Icon = quality === 'weak' ? SignalLow : SignalHigh;
  return (
    <span className={`call-network call-network--${quality}`}>
      <Icon size={20} aria-hidden="true" />
      {t(`network.${quality}`)}
    </span>
  );
}

/**
 * Before joining (VID-02, VID-04): the person's own tile, microphone and camera, the state of her connection, and Join call. A weak connection
 * suggests joining with audio only at once.
 */
export default function PreJoin({ call, media, onMedia, onJoin, joining, error, subtitle }) {
  const { t } = useTranslation('video');
  const weak = call.me.quality === 'weak';
  const preview = { ...call.me, here: true, mic: media.mic, camera: media.camera };
  return (
    <>
      <Card className="stack">
        <h2 className="card__title">{t('prejoin.title')}</h2>
        <p className="card__meta">{subtitle}</p>
        <Tile person={preview} />
        <div className="call-prejoin__network">
          <NetworkIndicator quality={call.me.quality} />
        </div>
        {weak && media.camera ? (
          <Banner
            status="attention"
            title={t('weak.title')}
            action={
              <Button variant="ghost" onClick={() => onMedia({ ...media, camera: false })}>
                {t('weak.switch')}
              </Button>
            }
          >
            {t('weak.preBody')}
          </Banner>
        ) : null}
        <div className="call-prejoin__switches">
          <Toggle label={t('prejoin.mic')} checked={media.mic} onChange={(mic) => onMedia({ ...media, mic })} />
          <Toggle label={t('prejoin.camera')} checked={media.camera} onChange={(camera) => onMedia({ ...media, camera })} />
        </div>
        <p className="card__meta call-prejoin__hint">
          {media.mic ? <Mic size={16} aria-hidden="true" /> : <MicOff size={16} aria-hidden="true" />}
          {media.camera ? <Video size={16} aria-hidden="true" /> : <VideoOff size={16} aria-hidden="true" />}
          {media.camera ? t('prejoin.hintVideo') : t('prejoin.hintAudio')}
        </p>
        {error ? (
          <p className="call-error" role="alert">
            {errorText(t, error)}
          </p>
        ) : null}
        <Button block loading={joining} onClick={onJoin}>
          <Video size={24} aria-hidden="true" />
          {t('prejoin.join')}
        </Button>
      </Card>
    </>
  );
}
