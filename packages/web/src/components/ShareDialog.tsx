import { useState, useEffect } from 'react';
import { fetchShares, shareList, revokeShare } from '../api/client';
import type { ListShare } from '../types/lists';
import styles from './ShareDialog.module.css';

interface ShareDialogProps {
  listId: string;
  onClose: () => void;
}

export default function ShareDialog({ listId, onClose }: ShareDialogProps) {
  const [shares, setShares] = useState<ListShare[]>([]);
  const [email, setEmail] = useState('');
  const [permission, setPermission] = useState<'read' | 'write'>('read');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadShares();
  }, [listId]);

  const loadShares = async () => {
    try {
      setLoading(true);
      const data = await fetchShares(listId);
      setShares(data);
    } catch (err) {
      console.error('Failed to load shares:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    
    setError('');
    try {
      const newShare = await shareList(listId, { email: email.trim(), permission });
      setShares((prev) => [...prev.filter(s => s.shared_with_user_id !== newShare.shared_with_user_id), newShare]);
      setEmail('');
    } catch (err: any) {
      setError(err?.message || 'Failed to share list');
    }
  };

  const handleRevoke = async (userId: string) => {
    try {
      await revokeShare(listId, userId);
      setShares((prev) => prev.filter((s) => s.shared_with_user_id !== userId));
    } catch (err) {
      console.error('Failed to revoke share:', err);
    }
  };

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} />
      <div className={styles.dialog}>
        <div className={styles.header}>
          <h2 className={styles.title}>Share List</h2>
          <button className={styles.closeButton} onClick={onClose}>
            ×
          </button>
        </div>

        <form onSubmit={handleShare} className={styles.form}>
          <div className={styles.inputGroup}>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className={styles.input}
              autoFocus
            />
            <select
              value={permission}
              onChange={(e) => setPermission(e.target.value as 'read' | 'write')}
              className={styles.select}
            >
              <option value="read">Can view</option>
              <option value="write">Can edit</option>
            </select>
          </div>
          {error && <div className={styles.error}>{error}</div>}
          <button type="submit" className={styles.shareButton}>
            Share
          </button>
        </form>

        <div className={styles.sharesList}>
          <h3 className={styles.sharesTitle}>People with access</h3>
          {loading ? (
            <div className={styles.loading}>Loading...</div>
          ) : shares.length === 0 ? (
            <div className={styles.emptyState}>No one has access yet</div>
          ) : (
            shares.map((share) => (
              <div key={share.id} className={styles.shareItem}>
                <div className={styles.shareInfo}>
                  <div className={styles.shareName}>{share.shared_with_user_name}</div>
                  <div className={styles.shareEmail}>{share.shared_with_user_email}</div>
                </div>
                <div className={styles.shareActions}>
                  <span className={styles.sharePermission}>
                    {share.permission === 'read' ? 'Can view' : 'Can edit'}
                  </span>
                  <button
                    onClick={() => handleRevoke(share.shared_with_user_id)}
                    className={styles.revokeButton}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
