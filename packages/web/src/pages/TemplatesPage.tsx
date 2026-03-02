import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTemplates } from '../hooks/useTemplates';
import TemplateDetail from '../components/TemplateDetail';
import styles from './TemplatesPage.module.css';

export default function TemplatesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { templates, loading, create } = useTemplates();
  const [isCreating, setIsCreating] = useState(false);
  const [newTemplateTitle, setNewTemplateTitle] = useState('');

  const selectedTemplateId = searchParams.get('template');

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTemplateTitle.trim()) return;
    try {
      const newTemplate = await create({ title: newTemplateTitle.trim() });
      setNewTemplateTitle('');
      setIsCreating(false);
      setSearchParams({ template: newTemplate.id });
    } catch (err) {
      console.error('Failed to create template:', err);
    }
  };

  return (
    <div className={styles.container}>
      <aside className={styles.sidebar}>
        <div className={styles.header}>
          <h2 className={styles.title}>Templates</h2>
          <button
            className={styles.newButton}
            onClick={() => setIsCreating(true)}
            title="New Template"
          >
            +
          </button>
        </div>

        {isCreating && (
          <form onSubmit={handleCreateTemplate} className={styles.createForm}>
            <input
              type="text"
              value={newTemplateTitle}
              onChange={(e) => setNewTemplateTitle(e.target.value)}
              placeholder="Template name"
              className={styles.createInput}
              autoFocus
              onBlur={() => {
                if (!newTemplateTitle.trim()) setIsCreating(false);
              }}
            />
          </form>
        )}

        {loading && !templates.length ? (
          <div className={styles.loading}>Loading...</div>
        ) : (
          <div className={styles.templatesList}>
            {templates.map((template) => (
              <button
                key={template.id}
                onClick={() => setSearchParams({ template: template.id })}
                className={`${styles.templateItem} ${
                  selectedTemplateId === template.id ? styles.templateItemActive : ''
                }`}
              >
                <span className={styles.templateIcon}>📄</span>
                <span className={styles.templateTitle}>{template.title}</span>
              </button>
            ))}
          </div>
        )}
      </aside>

      <main className={styles.content}>
        {selectedTemplateId ? (
          <TemplateDetail templateId={selectedTemplateId} />
        ) : (
          <div className={styles.placeholder}>
            <h1 className={styles.placeholderTitle}>Templates</h1>
            <p className={styles.placeholderText}>
              {templates.length === 0
                ? 'Create your first template to get started'
                : 'Select a template to view and edit'}
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
