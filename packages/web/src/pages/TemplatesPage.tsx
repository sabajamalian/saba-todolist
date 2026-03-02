import styles from './TemplatesPage.module.css';

export default function TemplatesPage() {
  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <h1 className={styles.title}>Templates</h1>
        <p className={styles.placeholder}>
          Create reusable templates for your lists
        </p>
      </div>
    </div>
  );
}
