import { FolderOpen, RotateCcw, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AppInfo } from '../../shared/ipc';
import { Button, Card, PageHeader } from '../components/ui';
import { useSettings } from '../hooks/useSettings';
import { api } from '../lib/api';

const PLATFORM: Record<string, string> = { darwin: 'macOS', win32: 'Windows', linux: 'Linux' };

export function AboutPage() {
  const { reset } = useSettings();
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    void api.getAppInfo().then(setInfo);
  }, []);

  return (
    <div className="page">
      <PageHeader title="About" />
      <div className="two-col">
        <div className="col">
          <Card>
            <div className="about-hero">
              <img src="./icon.png" alt="" width={72} height={72} />
              <div>
                <h2>Clock Screen Saver</h2>
                <p className="muted">Clock screensavers for macOS and Windows.</p>
                {info && <p className="small">Version {info.version}</p>}
              </div>
            </div>
          </Card>
          <Card title="Privacy">
            <div className="hint-row">
              <ShieldCheck size={18} />
              <span>
                Clock Screen Saver works entirely offline. It makes no network requests, needs no account, and keeps settings in a
                local file on this computer.
              </span>
            </div>
          </Card>
          <Card title="Keyboard">
            <dl className="kv">
              <dt>Preview screensaver</dt>
              <dd>
                <kbd>{info?.platform === 'darwin' ? '⌘' : 'Ctrl'}</kbd> <kbd>Shift</kbd> <kbd>P</kbd>
              </dd>
              {info?.platform === 'darwin' && (
                <>
                  <dt>Settings</dt>
                  <dd>
                    <kbd>⌘</kbd> <kbd>,</kbd>
                  </dd>
                </>
              )}
              <dt>Close screensaver</dt>
              <dd>Any key, click or mouse movement</dd>
            </dl>
          </Card>
        </div>
        <div className="col">
          {info && (
            <Card title="System">
              <dl className="kv">
                <dt>Platform</dt>
                <dd>
                  {PLATFORM[info.platform] ?? info.platform} ({info.arch})
                </dd>
                <dt>Electron</dt>
                <dd>{info.electron}</dd>
                <dt>Chromium</dt>
                <dd>{info.chrome}</dd>
                <dt>Node.js</dt>
                <dd>{info.node}</dd>
                <dt>Build</dt>
                <dd>{info.packaged ? 'Packaged' : 'Development'}</dd>
              </dl>
            </Card>
          )}
          <Card title="Settings file">
            <code className="path">{info?.settingsPath}</code>
            <div className="card-row-actions">
              <Button icon={<FolderOpen size={14} />} onClick={() => void api.openSettingsFolder()}>
                Show in {info?.platform === 'win32' ? 'Explorer' : 'Finder'}
              </Button>
              {confirming ? (
                <>
                  <Button
                    variant="danger"
                    onClick={() => {
                      void reset();
                      setConfirming(false);
                    }}
                  >
                    Yes, reset everything
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirming(false)}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button variant="ghost" icon={<RotateCcw size={14} />} onClick={() => setConfirming(true)}>
                  Reset all settings
                </Button>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
