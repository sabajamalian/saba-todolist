import styles from './ListsPage.module.css';

export default function ListsPage() {
  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <h1 className={styles.title}>My Lists</h1>
        <p className={styles.placeholder}>
          Select a list from the sidebar or create a new one
        </p>
      </div>
    </div>
  );
}
