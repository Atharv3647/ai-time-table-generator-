import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import TimetableForm from './components/TimetableForm';
import './App.css';

function App() {
  return (
    <div className="App">
      <Router>
        <Routes>
          <Route path='/'element={<TimetableForm/>} />
        </Routes>
      </Router>
    </div>
  );
}

export default App;