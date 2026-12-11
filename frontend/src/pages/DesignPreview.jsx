import { useState } from 'react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Spinner from '../components/ui/Spinner';
import Toast from '../components/ui/Toast';
import Modal from '../components/ui/Modal';

export default function DesignPreview() {
  const [theme, setTheme] = useState('dark');
  const [modalOpen, setModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
  };

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1>IronLog Design Preview</h1>
        <Button variant="outline" onClick={toggleTheme}>
          Switch to {theme === 'dark' ? 'Light' : 'Dark'}
        </Button>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <h3 style={{ marginBottom: 12 }}>Buttons & Spinner</h3>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button variant="primary">Primary Inverted</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="primary" disabled>
            Disabled
          </Button>
          <Spinner />
        </div>
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <h3 style={{ marginBottom: 12 }}>Badges</h3>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Badge>Default</Badge>
          <Badge inverted>Inverted</Badge>
        </div>
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <h3 style={{ marginBottom: 12 }}>Inputs</h3>
        <Input label="Member ID" defaultValue="E058" valid />
        <Input label="Password" type="password" defaultValue="secret123" />
        <Input label="Receipt Number" defaultValue="BAD" error="Receipt number already exists" />
      </Card>

      <Card>
        <h3 style={{ marginBottom: 12 }}>Modal & Toast</h3>
        <div style={{ display: 'flex', gap: 12 }}>
          <Button variant="outline" onClick={() => setModalOpen(true)}>
            Open Modal
          </Button>
          <Button variant="outline" onClick={() => setToastMsg('Action completed')}>
            Show Toast
          </Button>
        </div>
      </Card>

      <Modal open={modalOpen} title="Confirm Action" onClose={() => setModalOpen(false)}>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>
          Monolithic modal dialog preview.
        </p>
        <Button variant="primary" onClick={() => setModalOpen(false)}>
          Close
        </Button>
      </Modal>

      <Toast message={toastMsg} onClose={() => setToastMsg('')} />
    </div>
  );
}
