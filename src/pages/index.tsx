import { ReactElement } from 'react';
import Seo from '../components/seo/Seo';
import Layout from '../components/layout/Layout';
import Hero from '../components/homepage/Hero';
import SelectedWork from '../components/homepage/SelectedWork';
import Experience from '../components/homepage/Experience';
import TicTacToe from '../components/homepage/TicTacToe';
import Agents from '../components/homepage/Agents';
import Approach from '../components/homepage/Approach';
import About from '../components/homepage/About';
import Contact from '../components/homepage/Contact';

const Homepage = () => (
  <>
    <Seo />
    <Hero />
    <SelectedWork />
    <Experience />
    <Agents />
    <Approach />
    <About />
    <TicTacToe />
    <Contact />
  </>
);

Homepage.getLayout = (page: ReactElement) => {
  return <Layout>{page}</Layout>;
};

export default Homepage;
