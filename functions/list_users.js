const admin = require('firebase-admin');

// Initialize the app if it hasn't been initialized
if (!admin.apps.length) {
  admin.initializeApp();
}

async function listAllUsers(nextPageToken) {
  let userCount = 0;
  
  try {
    const listUsersResult = await admin.auth().listUsers(1000, nextPageToken);
    
    console.log("----------------------------------------------------------------------------------");
    console.log(String("NAME").padEnd(30) + " | " + String("EMAIL").padEnd(30) + " | " + "CREATION DATE");
    console.log("----------------------------------------------------------------------------------");
    
    listUsersResult.users.forEach((userRecord) => {
      userCount++;
      const name = userRecord.displayName || 'N/A';
      const email = userRecord.email || 'N/A';
      const creationTime = new Date(userRecord.metadata.creationTime).toLocaleString();
      
      console.log(String(name).padEnd(30) + " | " + String(email).padEnd(30) + " | " + creationTime);
    });
    
    console.log("----------------------------------------------------------------------------------");
    console.log(`Total users found in this batch: ${userCount}`);
    
    if (listUsersResult.pageToken) {
      await listAllUsers(listUsersResult.pageToken);
    }
  } catch (error) {
    console.error('Error listing users:', error);
  }
}

listAllUsers();
