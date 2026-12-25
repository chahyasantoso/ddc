import { assertNever } from '../../lib/assertNever';
import { Icon, Spinner } from './ui';
import { preparedOf, type Item, type Upload } from './useUploads';

interface PendingPhotoProps {
  item: Item;
  /** Whether the list is being sent. */
  sending: boolean;
  /** Key of the photo the AI is writing for. */
  writing: string | null;
  onChange: (part: Partial<Pick<Item, 'caption' | 'backdrop'>>) => void;
  onRemove: () => void;
  onAskAi: (file: File) => void;
}

/** One picked photo that is not on the site yet. */
export function PendingPhoto({ item, sending, writing, onChange, onRemove, onAskAi }: PendingPhotoProps) {
  const { upload } = item;
  const file = preparedOf(upload)?.file;
  const writingThis = writing === item.key;
  const unreadable = upload.state === 'unreadable';
  return (
    <li data-state={upload.state}>
      <span className="pending-photo">
        <UploadPicture upload={upload} />
      </span>
      <div>
        {unreadable ? (
          <p>{item.name}</p>
        ) : (
          <textarea
            value={item.caption}
            onChange={(e) => onChange({ caption: e.target.value })}
            placeholder="Caption (bisa diisi nanti)"
            aria-label={`Caption untuk ${item.name}`}
            rows={2}
            disabled={sending || writingThis}
          />
        )}
        {'error' in upload && <p className="error">{upload.error}</p>}
        <div className="pending-tools">
          {!unreadable && (
            <>
              <button type="button" className="btn quiet small" onClick={() => file && onAskAi(file)} disabled={!file || sending || writing !== null}>
                {writingThis ? <Spinner /> : <Icon name="spark" size={18} />} AI
              </button>
              <button
                type="button"
                className="btn quiet small"
                aria-pressed={item.backdrop}
                onClick={() => onChange({ backdrop: !item.backdrop })}
                disabled={sending}
              >
                <Icon name="wide" size={18} /> Latar
              </button>
            </>
          )}
          <button type="button" className="round" aria-label={`Keluarkan ${item.name}`} onClick={onRemove} disabled={sending || writingThis}>
            <Icon name="close" size={18} />
          </button>
        </div>
      </div>
    </li>
  );
}

function UploadPicture({ upload }: { upload: Upload }) {
  switch (upload.state) {
    case 'preparing':
      return <Spinner />;
    case 'unreadable':
      return null;
    case 'sending':
      return (
        <>
          <img src={upload.preview} alt="" />
          <Spinner />
        </>
      );
    case 'ready':
    case 'failed':
      return <img src={upload.preview} alt="" />;
    default:
      return assertNever(upload);
  }
}
