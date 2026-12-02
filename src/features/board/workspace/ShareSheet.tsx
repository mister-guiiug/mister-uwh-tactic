import { useEffect, useState } from 'react';
import {
  Clapperboard,
  Film,
  ImageDown,
  LayoutGrid,
  Link2,
  MonitorPlay,
  Printer,
  QrCode,
} from 'lucide-react';
import { Sheet } from '@mister-guiiug/dev-pwa-config/react/sheet';
import { useToast } from '@mister-guiiug/dev-pwa-config/react/toast';
import { qrToDataUrl } from '@mister-guiiug/dev-pwa-config/qr';
import { downloadBlob } from '@mister-guiiug/dev-pwa-config/download';
import { shareOrCopy } from '@mister-guiiug/dev-pwa-config/share';
import { useI18n } from '../../../i18n/index.ts';
import { noteUsage } from '../../../app/usage.ts';
import { AudienceChoice } from '../AudienceChoice.tsx';
import { sceneCanvas } from '../canvasRegistry.ts';
import { canRecord, fileName, recordCanvas } from '../exporting.ts';
import { useBoardLabels } from '../labels.ts';
import { useLineLabel } from '../lineLabel.ts';
import { QR_CAPACITY, shareUrl, shortShareUrl } from '../share.ts';
import { boardStore, useBoard } from '../store.ts';
import { videoSupported } from '../video/support.ts';
import { MenuItem } from './MenuItem.tsx';
import { usePhaseVideo } from './usePhaseVideo.ts';
import { VideoSheet } from './VideoSheet.tsx';

const appBase = () => `${window.location.origin}${import.meta.env.BASE_URL}`;

interface Props {
  open: boolean;
  onClose: () => void;
  /** La vue 3D est-elle affichée (sa vidéo s'enregistre depuis elle) ? */
  has3d: boolean;
  onPrint: () => void;
}

/**
 * « PARTAGER » : TOUT CE QUI FAIT SORTIR LA PHASE DU TABLEAU (ADR 0045) — le
 * lien, le lien pour les joueurs, l'image de l'étape et celle de la phase,
 * la vidéo, le QR code, la fiche à imprimer.
 *
 * C'était le premier des six groupes du menu « ⋯ » : treize actions, sur
 * deux écrans de téléphone (relevé du 02/12/2026). Transmettre est un des
 * trois moments de l'application : il a sa feuille, et ne se cherche plus
 * entre « Présenter » et « Nouveau schéma ».
 *
 * Chaque entrée garde la phrase qui dit ce qu'elle fait. Le QR code et la
 * vidéo ouvrent leur propre feuille, une fois celle-ci refermée.
 */
export function ShareSheet({ open, onClose, has3d, onPrint }: Props) {
  const { t, fmt, m } = useI18n();
  const toast = useToast();
  const tactic = useBoard(s => s.tactic);
  const labels = useBoardLabels();
  const [recording, setRecording] = useState(false);
  const [imaging, setImaging] = useState(false);
  /** Le QR code ouvre-t-il le lien « pour les joueurs » (ADR 0035) ? */
  const [qrPlayers, setQrPlayers] = useState(false);
  const [qr, setQr] = useState<{ src: string | null; bytes: number } | null>(
    null
  );
  const video = usePhaseVideo();
  const [canVideo, setCanVideo] = useState(false);
  const steps = tactic.steps.length;
  /*
   * SUR UNE VARIANTE, LES SORTIES PRENNENT LA LIGNE AFFICHÉE (ADR 0027) —
   * image de la phase, vidéo, fiche —, et le disent.
   */
  const lineName = useLineLabel();
  const onLine = (hint: string) =>
    lineName ? `${hint} ${t('variants.onLine', { line: lineName })}` : hint;
  const titled = (title: string) =>
    lineName ? t('variants.titleWithLine', { title, line: lineName }) : title;

  // La vidéo de la phase n'apparaît qu'une fois le navigateur sondé.
  useEffect(() => {
    if (!open || steps < 2) return;
    let live = true;
    void videoSupported().then(ok => {
      if (live) setCanVideo(ok);
    });
    return () => {
      live = false;
    };
  }, [open, steps]);

  /** Ferme la feuille, PUIS agit : une feuille ne s'ouvre pas sur une autre. */
  const then = (action: () => void) => () => {
    onClose();
    action();
  };

  /**
   * LA VIDÉO DE LA VUE 3D : on rejoue la phase depuis le début et on filme
   * le canevas jusqu'à la dernière étape.
   */
  const record = async () => {
    const canvas = sceneCanvas();
    if (!canvas) {
      toast.show(t('export.videoNeeds3d'), { tone: 'error' });
      return;
    }
    const store = boardStore;
    store.getState().goTo(0);
    setRecording(true);
    noteUsage('recording');
    const done = new Promise<void>(resolve => {
      const unsubscribe = store.subscribe(state => {
        if (!state.playing) {
          unsubscribe();
          resolve();
        }
      });
    });
    store.getState().play();
    const ok = await recordCanvas(
      canvas,
      done,
      fileName(store.getState().tactic.name)
    );
    setRecording(false);
    toast.show(ok ? t('export.videoSaved') : t('export.videoUnsupported'), {
      tone: ok ? 'success' : 'error',
    });
  };

  /**
   * Une image, partagée par la feuille du système quand il sait partager un
   * fichier (téléphone), téléchargée sinon. Le module qui la dessine se
   * charge au premier usage : il n'alourdit pas l'accueil.
   */
  const shareImage = async (whole: boolean) => {
    setImaging(true);
    try {
      const { renderPhaseImage, renderStepImage } =
        await import('../stepImage.tsx');
      const { tactic: current, step } = boardStore.getState();
      const title = titled(current.name || t('board.untitled'));
      const total = current.steps.length;
      const stepLabel = (i: number) =>
        `${t('board.stepOf', { step: i + 1, total })} · ${fmt.number(
          current.steps[i]!.duration
        )} s`;
      const blob = whole
        ? await renderPhaseImage(current, labels, {
            title,
            subtitle: fmt.plural(total, m.board.stepCount, { count: total }),
            steps: current.steps.map((s, i) => ({
              label: stepLabel(i),
              note: s.note,
            })),
            brand: t('app.name'),
          })
        : await renderStepImage(current, step, labels, {
            title,
            subtitle: stepLabel(step),
            note: current.steps[step]!.note,
            brand: t('app.name'),
          });
      const name = whole
        ? `${fileName(current.name)}-phase.png`
        : `${fileName(current.name)}-etape-${step + 1}.png`;
      const file = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title });
      } else {
        downloadBlob(blob, name);
        toast.show(t('export.imageSaved'), { tone: 'success' });
      }
    } catch (error) {
      // Fermer la feuille de partage n'est pas un échec.
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        toast.show(t('export.imageFailed'), { tone: 'error' });
      }
    } finally {
      setImaging(false);
    }
  };

  const openQr = async (players = qrPlayers) => {
    // Le lien emporte le document : toutes les lignes (ADR 0027).
    const url = await shortShareUrl(boardStore.getState().doc, appBase(), {
      player: players,
    });
    const bytes = new TextEncoder().encode(url).length;
    if (bytes > QR_CAPACITY) {
      setQr({ src: null, bytes });
      return;
    }
    try {
      const src = await qrToDataUrl(url, {
        width: 640,
        margin: 2,
        errorCorrectionLevel: 'L',
        loader: () => import('uqr'),
      });
      setQr({ src, bytes });
    } catch {
      setQr({ src: null, bytes });
    }
  };

  /**
   * LE LIEN : la feuille de partage du système au téléphone, le
   * presse-papiers ailleurs.
   */
  const shareLink = async (player = false) => {
    const result = await shareOrCopy({
      title: tactic.name || t('board.untitled'),
      text: player ? t('export.playerLinkHint') : t('schemas.shareText'),
      // Lisible, donc synchrone : la feuille de partage s'ouvre dans le geste.
      url: shareUrl(boardStore.getState().doc, appBase(), { player }),
    });
    if (player && (result === 'shared' || result === 'copied')) {
      noteUsage('playerLink');
    }
    if (result === 'copied') {
      toast.show(t('schemas.copied'), { tone: 'success' });
    } else if (result === 'failed') {
      toast.show(t('export.linkFailed'), { tone: 'error' });
    }
  };

  return (
    <>
      <Sheet
        open={open}
        title={t('board.share')}
        onClose={onClose}
        // Sur grand écran, au pointeur, la feuille se pose sous la barre, du
        // côté de son bouton, au lieu du centre de l'écran (`DropdownMenu`
        // adaptatif d'Astryx) ; elle garde son comportement de boîte.
        className="uwh-actions-sheet"
      >
        <ul className="uwh-menu">
          <MenuItem
            icon={<Link2 size={20} />}
            label={t('export.link')}
            hint={t('export.linkHint')}
            onClick={then(() => void shareLink())}
          />
          {/* LE LIEN « POUR LES JOUEURS » (ADR 0035) : il s'ouvre en
              présentation — un joueur tourne les étapes, il n'édite pas. */}
          <MenuItem
            icon={<MonitorPlay size={20} />}
            label={t('export.playerLink')}
            hint={t('export.playerLinkHint')}
            onClick={then(() => void shareLink(true))}
          />
          <MenuItem
            icon={<ImageDown size={20} />}
            label={imaging ? t('export.imageWorking') : t('export.image')}
            hint={t('export.imageHint')}
            disabled={imaging}
            onClick={then(() => void shareImage(false))}
          />
          {steps > 1 ? (
            <MenuItem
              icon={<LayoutGrid size={20} />}
              label={
                imaging ? t('export.imageWorking') : t('export.phaseImage')
              }
              hint={onLine(t('export.phaseImageHint'))}
              disabled={imaging}
              onClick={then(() => void shareImage(true))}
            />
          ) : null}
          {steps > 1 && canVideo ? (
            <MenuItem
              icon={<Clapperboard size={20} />}
              label={t('video.action')}
              hint={onLine(t('video.hint'))}
              disabled={video.state.phase === 'working'}
              onClick={then(() => void video.start())}
            />
          ) : null}
          {/* LA VIDÉO DE LA VUE 3D NE PARAÎT QU'AVEC ELLE. En 2D, l'entrée
              restait grisée et renvoyait à une vue qu'on n'avait pas sous
              les yeux ; la phase en vidéo, juste au-dessus, sort du
              tableau 2D et ne demande rien. */}
          {has3d ? (
            <MenuItem
              icon={<Film size={20} />}
              label={recording ? t('export.recording') : t('export.video')}
              disabled={steps < 2 || !canRecord() || recording}
              onClick={then(() => void record())}
            />
          ) : null}
          <MenuItem
            icon={<QrCode size={20} />}
            label={t('export.qr')}
            onClick={then(() => void openQr())}
          />
          <MenuItem
            icon={<Printer size={20} />}
            label={t('export.print')}
            hint={
              lineName ? t('variants.onLine', { line: lineName }) : undefined
            }
            onClick={then(onPrint)}
          />
        </ul>
      </Sheet>
      <Sheet
        open={qr !== null}
        title={t('export.qrTitle')}
        onClose={() => setQr(null)}
      >
        <AudienceChoice
          className="mb-3"
          label={t('export.qrFor')}
          players={qrPlayers}
          onChange={players => {
            setQrPlayers(players);
            void openQr(players);
          }}
        />
        {qr?.src ? (
          <div className="flex flex-col items-center gap-3">
            <img
              src={qr.src}
              alt={t('export.qrAlt')}
              width={320}
              height={320}
              className="uwh-qr"
            />
            <p className="m-0 text-supporting">
              {t('export.qrSize', {
                bytes: fmt.number(qr.bytes),
                max: fmt.number(QR_CAPACITY),
              })}
            </p>
          </div>
        ) : qr ? (
          <p role="alert" className="m-0">
            {t('export.qrTooLong', {
              bytes: fmt.number(qr.bytes),
              max: fmt.number(QR_CAPACITY),
            })}
          </p>
        ) : null}
      </Sheet>
      <VideoSheet
        state={video.state}
        onCancel={video.cancel}
        onDeliver={() => void video.deliver()}
      />
    </>
  );
}
