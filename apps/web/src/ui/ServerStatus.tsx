import { useAppStore, type ServerStatus as Status } from '../store/appStore';

const LABELS: Record<Status, string> = {
  checking: 'Backend: sprawdzanie…',
  online: 'Backend: online',
  offline: 'Backend: offline',
};

export function ServerStatus() {
  const status = useAppStore((state) => state.serverStatus);

  return (
    <p role="status" data-status={status} style={{ margin: 0 }}>
      {LABELS[status]}
    </p>
  );
}
