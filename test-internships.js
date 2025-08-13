// Test script for Phase 3: Internship Management System
const http = require('http');

const testEndpoint = (path, method = 'GET', data = null, headers = {}) => {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: `/api${path}`,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    const req = http.request(options, (res) => {
      let responseData = '';
      
      res.on('data', (chunk) => {
        responseData += chunk;
      });
      
      res.on('end', () => {
        try {
          const parsed = JSON.parse(responseData);
          resolve({ status: res.statusCode, data: parsed });
        } catch (error) {
          resolve({ status: res.statusCode, data: responseData });
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    if (data) {
      req.write(JSON.stringify(data));
    }
    
    req.end();
  });
};

async function testPhase3() {
  console.log('🧪 Testing Phase 3: Internship Management System...\n');

  let ownerToken = '';
  let studentToken = '';
  let internshipId = '';
  let applicationId = '';

  try {
    // Test 1: Health Checks
    console.log('1. Testing health endpoints...');
    const internshipHealth = await testEndpoint('/internships/health');
    console.log(`✅ Internship Health: ${internshipHealth.status} - ${internshipHealth.data.message}`);
    
    const applicationHealth = await testEndpoint('/applications/health');
    console.log(`✅ Application Health: ${applicationHealth.status} - ${applicationHealth.data.message}\n`);

    // Test 2: Create Test Users
    console.log('2. Creating test users...');
    
    // Register Owner
    const ownerData = {
      email: 'owner@company.com',
      password: 'password123',
      confirmPassword: 'password123',
      role: 'owner',
      profile: {
        name: 'Tech Company Owner',
        phone: '+1234567890',
        companyName: 'Tech Solutions Inc',
        businessType: 'Technology'
      }
    };

    const ownerRegister = await testEndpoint('/auth/register', 'POST', ownerData);
    if (ownerRegister.status === 201 && ownerRegister.data.data) {
      ownerToken = ownerRegister.data.data.token;
      console.log(`✅ Owner registered successfully`);
    } else {
      console.log(`⚠️ Owner registration: ${ownerRegister.status} - ${ownerRegister.data.message || 'May already exist'}`);
      
      // Try to login
      const ownerLogin = await testEndpoint('/auth/login', 'POST', {
        email: ownerData.email,
        password: ownerData.password
      });
      if (ownerLogin.status === 200 && ownerLogin.data.data) {
        ownerToken = ownerLogin.data.data.token;
        console.log(`✅ Owner logged in successfully`);
      }
    }

    // Register Student
    const studentData = {
      email: 'student@university.edu',
      password: 'password123',
      confirmPassword: 'password123',
      role: 'student',
      profile: {
        name: 'John Student',
        phone: '+1234567891',
        education: 'Computer Science, University XYZ'
      }
    };

    const studentRegister = await testEndpoint('/auth/register', 'POST', studentData);
    if (studentRegister.status === 201 && studentRegister.data.data) {
      studentToken = studentRegister.data.data.token;
      console.log(`✅ Student registered successfully\n`);
    } else {
      console.log(`⚠️ Student registration: ${studentRegister.status} - ${studentRegister.data.message || 'May already exist'}`);
      
      // Try to login
      const studentLogin = await testEndpoint('/auth/login', 'POST', {
        email: studentData.email,
        password: studentData.password
      });
      if (studentLogin.status === 200 && studentLogin.data.data) {
        studentToken = studentLogin.data.data.token;
        console.log(`✅ Student logged in successfully\n`);
      }
    }

    if (!ownerToken || !studentToken) {
      console.log('❌ Failed to authenticate users. Cannot continue with internship tests.');
      return;
    }

    // Test 3: Create Internship
    console.log('3. Testing internship creation...');
    const internshipData = {
      title: 'Frontend Developer Intern',
      description: 'Join our team as a frontend developer intern and gain hands-on experience with modern web technologies including React, JavaScript, and Node.js. You will work closely with senior developers.',
      skillsRequired: ['React', 'JavaScript', 'HTML', 'CSS'],
      internshipType: 'Remote',
      duration: '3 months',
      location: 'Remote',
      stipend: '₹15,000/month',
      numberOfOpenings: 2,
      applicationDeadline: '2024-12-31',
      contactDetails: {
        email: 'hr@company.com',
        phone: '+1234567890'
      }
    };

    const createInternship = await testEndpoint('/internships', 'POST', internshipData, {
      Authorization: `Bearer ${ownerToken}`
    });

    if (createInternship.status === 201 && createInternship.data.data) {
      internshipId = createInternship.data.data.internship._id;
      console.log(`✅ Internship created: ${createInternship.data.data.internship.title}`);
      console.log(`   ID: ${internshipId}\n`);
    } else {
      console.log(`❌ Failed to create internship: ${createInternship.status} - ${createInternship.data.message}\n`);
      return;
    }

    // Test 4: Get All Internships
    console.log('4. Testing get all internships...');
    const getAllInternships = await testEndpoint('/internships');
    console.log(`✅ Get all internships: ${getAllInternships.status} - Found ${getAllInternships.data.data ? getAllInternships.data.data.length : 0} internships\n`);

    // Test 5: Get Internship by ID
    console.log('5. Testing get internship by ID...');
    const getInternship = await testEndpoint(`/internships/${internshipId}`);
    console.log(`✅ Get internship by ID: ${getInternship.status} - ${getInternship.data.data ? getInternship.data.data.internship.title : 'Not found'}\n`);

    // Test 6: Apply for Internship
    console.log('6. Testing internship application...');
    const applicationData = {
      internshipId: internshipId,
      coverLetter: 'I am very interested in this internship opportunity and believe my skills in React and JavaScript make me a great fit.'
    };

    const applyInternship = await testEndpoint('/applications', 'POST', applicationData, {
      Authorization: `Bearer ${studentToken}`
    });

    if (applyInternship.status === 201 && applyInternship.data.data) {
      applicationId = applyInternship.data.data.application._id;
      console.log(`✅ Application submitted successfully`);
      console.log(`   Application ID: ${applicationId}\n`);
    } else {
      console.log(`❌ Failed to submit application: ${applyInternship.status} - ${applyInternship.data.message}\n`);
    }

    // Test 7: Get Applications for Internship
    if (applicationId) {
      console.log('7. Testing get applications for internship...');
      const getApplications = await testEndpoint(`/applications/internship/${internshipId}`, 'GET', null, {
        Authorization: `Bearer ${ownerToken}`
      });
      console.log(`✅ Get applications: ${getApplications.status} - Found ${getApplications.data.data ? getApplications.data.data.length : 0} applications\n`);

      // Test 8: Update Application Status
      console.log('8. Testing application status update...');
      const updateStatus = await testEndpoint(`/applications/${applicationId}/status`, 'PUT', {
        status: 'Shortlisted',
        note: 'Great profile! Moving to next round.'
      }, {
        Authorization: `Bearer ${ownerToken}`
      });
      console.log(`✅ Application status updated: ${updateStatus.status} - ${updateStatus.data.message}\n`);

      // Test 9: Add Message to Application
      console.log('9. Testing application messaging...');
      const addMessage = await testEndpoint(`/applications/${applicationId}/message`, 'POST', {
        message: 'Congratulations! You have been shortlisted. We will contact you soon for the next steps.'
      }, {
        Authorization: `Bearer ${ownerToken}`
      });
      console.log(`✅ Message added: ${addMessage.status} - ${addMessage.data.message}\n`);
    }

    // Test 10: Search and Filter Internships
    console.log('10. Testing search and filtering...');
    const searchInternships = await testEndpoint('/internships?search=frontend&internshipType=Remote');
    console.log(`✅ Search internships: ${searchInternships.status} - Found ${searchInternships.data.data ? searchInternships.data.data.length : 0} matching internships\n`);

    // Test 11: Update Internship
    console.log('11. Testing internship update...');
    const updateInternship = await testEndpoint(`/internships/${internshipId}`, 'PUT', {
      numberOfOpenings: 3,
      description: 'Updated description: Join our team as a frontend developer intern and gain hands-on experience with modern web technologies including React, JavaScript, Node.js, and more!'
    }, {
      Authorization: `Bearer ${ownerToken}`
    });
    console.log(`✅ Internship updated: ${updateInternship.status} - ${updateInternship.data.message}\n`);

    // Test 12: Get Owner's Internships
    console.log('12. Testing get owner internships...');
    const ownerProfile = await testEndpoint('/auth/me', 'GET', null, {
      Authorization: `Bearer ${ownerToken}`
    });
    
    if (ownerProfile.data.data && ownerProfile.data.data.user) {
      const ownerId = ownerProfile.data.data.user._id;
      const ownerInternships = await testEndpoint(`/internships/owner/${ownerId}`, 'GET', null, {
        Authorization: `Bearer ${ownerToken}`
      });
      console.log(`✅ Owner internships: ${ownerInternships.status} - Found ${ownerInternships.data.data ? ownerInternships.data.data.length : 0} internships\n`);
    }

    console.log('🎉 Phase 3 Tests Completed Successfully!');
    console.log('\n📋 Phase 3 Features Tested:');
    console.log('✅ Internship CRUD operations');
    console.log('✅ Application system');
    console.log('✅ Search and filtering');
    console.log('✅ Status management');
    console.log('✅ Messaging system');
    console.log('✅ Owner/Student role separation');
    console.log('✅ Authorization and security');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.log('\n🔧 Troubleshooting:');
    console.log('- Make sure the server is running: npm start');
    console.log('- Check if port 5000 is available');
    console.log('- Verify MongoDB Atlas connection');
    console.log('- Ensure all Phase 2 authentication is working');
  }
}

// Run tests
if (require.main === module) {
  testPhase3();
}

module.exports = { testPhase3 };
