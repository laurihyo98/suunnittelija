import { Navigate, useParams } from 'react-router-dom';
import { CATEGORIES } from '../types';
import GoalList from '../components/GoalList';
import HabitList from '../components/HabitList';

export default function CategoryPage() {
  const { id } = useParams();
  const cat = CATEGORIES.find((c) => c.id === id);
  if (!cat) return <Navigate to="/" replace />;
  return (
    <>
      <h1>{cat.name}</h1>
      <p className="muted">{cat.blurb}</p>
      <GoalList category={cat.id} />
      <HabitList category={cat.id} />
    </>
  );
}
