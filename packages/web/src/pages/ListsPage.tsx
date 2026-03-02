import { useSearchParams } from 'react-router-dom';
import ListDetail from '../components/ListDetail';
import styles from './ListsPage.module.css';

export default function ListsPage() {
  const [searchParams] = useSearchParams();
  const listId = searchParams.get('list');

  if (!listId) {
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

  return <ListDetail listId={listId} />;
}
