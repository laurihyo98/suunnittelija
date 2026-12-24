import { Navigate, useParams } from 'react-router-dom';
import { useData } from '../data';
import GoalList from '../components/GoalList';
import HabitList from '../components/HabitList';

export default function CategoryPage() {
  const { id } = useParams();
  const { categories } = useData();
  const cat = categories.find((c) => c.id === id);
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
