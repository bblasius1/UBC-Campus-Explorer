import { Box, TextField, Typography } from "@mui/material";
import { useEffect, useState } from "react";
import { IBuilding, IRoom} from "../../utils/typesConstants";

// Chatgpt generated code has been used partially for UI buttons and styling of UI components

const BuildingList = ({ buildings, onMapClick}: { buildings: IBuilding, onMapClick: Function }) => {

  return (
    <Box sx={{ padding: '20px' }}>
      <Typography variant="h5" sx={{ marginBottom: '10px' }} align='left'>
        Buildings
      </Typography>
      <Box sx={{
            minHeight: '300px',
            maxHeight: '300px',
            overflowY: 'auto',  
            border: '1px solid #ddd', 
            padding: '10px'
          }}>
        
        {Object.keys(buildings).map((buildingName, index) => (
            <Typography
              key={index}
              variant="h6"
              sx={{
                cursor: 'pointer',
                padding: '5px',    
                '&:hover': {
                  backgroundColor: '#f0f0f0', 
                },
              }}
              onClick={() => onMapClick(buildingName)} 
            >
              {buildingName}
            </Typography>
          ))}
      </Box>
    </Box>
  );
};

export default BuildingList;


