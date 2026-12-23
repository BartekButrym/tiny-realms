import { useTexts } from '../i18n/texts';
import { useAppStore } from '../store/appStore';

export function ServerStatus() {
  const words = useTexts().ui.server;
  const status = useAppStore((state) => state.serverStatus);

  return (
    <p role="status" data-status={status} style={{ margin: 0 }}>
      {words[status]}
    </p>
  );
}
