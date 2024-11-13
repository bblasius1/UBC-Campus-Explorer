import React, { createContext, useContext, useState, ReactNode } from 'react';

// Define the structure of the building and room data
interface IBuilding {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

interface IRoom {
  id: string;
  name: string;
  buildingId: string;
}

interface IBuildingContext {
  buildings: IBuilding[];
  rooms: IRoom[];
  selectBuilding: (building: IBuilding) => void;
  addRoomToSelection: (room: IRoom) => void;
  removeRoomFromSelection: (roomId: string) => void;
}

// Create the context
const BuildingContext = createContext<IBuildingContext | undefined>(undefined);

// Provider component

// Custom hook to use the context
export const useBuildingContext = (): IBuildingContext => {
  const context = useContext(BuildingContext);
  if (!context) {
    throw new Error('useBuildingContext must be used within a BuildingProvider');
  }
  return context;
};