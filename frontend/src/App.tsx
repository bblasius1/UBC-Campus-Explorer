import React, { useEffect } from 'react';
import logo from './logo.svg';
import './App.css';
import CampusExplorer from './pages/CampusExplorer';
import { APIProvider } from '@vis.gl/react-google-maps';
import { addDataset } from './services/buildingService';

/**
 * App Setup:
 * based on design, we want:
 * search bar component
 * map, on the left side. Maps API -> these need to have pins on it -> selecting pins overlay the two tiles and shows rooms within to click
 * on the top right, tile of list of all buildings, clickable -> component
 * empty tile of the selected rooms -> component
 * 
 * 
 * on selecting a room, add it to a context? this is a global state. Every single time a room is added it should calculate distance and walking time.
 * sorting is a spearte even, we dont need to do it every single time
 * 
 * 
 * Components:
 * room element/class, a list entry representing a room
 * building element/class, a list entry repersenting a room
 * popup tile, representing a list of rooms of a event after selecting/searching a building
 * 
 * tile, representing list of buildings (all of it), using search bar will filter out this tile
 * tile, representing list of selected rooms. maybe we need a context representing the list of selected rooms, up to three
 * there should be an event on every addition of a room
 * 
 * search UI: filters out the buildings tile based on the entered name. Ill have hard coded list of room names
 * sort button: initiates sorting logic
 * 
 * 
 * endpoints ideas:
 * need to somehow have all lat and longtitude of each BUILDING not rooms (this shouldnt be difficult). I need to do this first to integrate
 * into google maps API.  I would also want the endpoint to return a name of the building. You can decide waht this name might be like, but since 
 * this name is gonna be used to fetch all the rooms within that building something related to room shortnames migh tbe good so that its easy to
 * query the rooms within a building
 * -> its only going to be called once in app initalization. 
 * We could also just hardcode all of the latitudes and longitudes instead, lmk which you want to do
 * 
 * 
 * 
 */
const API_KEY = process.env.REACT_APP_GOOGLE_MAPS_API || '';
const filePathRooms = '../assets/campus.zip';


function App() {
  useEffect(() => {
    const addRoomsDataset = async () => {
      console.log("adding rooms");
      try {
        const response = await addDataset('rooms', 'rooms', filePathRooms);
      } catch {
        console.log("Failed to add rooms dataset");
      }
    }
    addRoomsDataset();
  },[]);

  return (
    <div className="App">
      <APIProvider apiKey={API_KEY}>
        <CampusExplorer />
     </APIProvider>
    </div>
  );
}

export default App;
