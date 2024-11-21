
export const fetchRooms = async (buildingName : string): Promise<any> => {
  try {
    const query = {
      WHERE: {
        IS: {
          rooms_shortname: buildingName
        }
      },
      OPTIONS: {
        COLUMNS: [
          "rooms_shortname",
          "rooms_name",
          "rooms_seats",
          "rooms_number",
          "rooms_address",
          "rooms_lat",
          "rooms_lon"
        ]
      }
    };
    const response = await fetch("/query", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(query)
    });

    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error fetching data:", error);
    throw error;
  }
};

export const fetchRoomWithName= async (roomName : string): Promise<any> => {
  try {
    const query = {
      WHERE: {
        IS: {
          rooms_name: roomName
        }
      },
      OPTIONS: {
        COLUMNS: [
          "rooms_shortname",
          "rooms_name",
          "rooms_seats",
          "rooms_number",
          "rooms_address",
          "rooms_lat",
          "rooms_lon"
        ]
      }
    };
    const response = await fetch("/query", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(query)
    });

    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Error fetching data:", error);
    throw error;
  }
};