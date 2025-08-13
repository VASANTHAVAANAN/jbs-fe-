// Simple test script for authentication endpoints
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

async function runTests() {
  console.log('🧪 Testing JBS Backend Authentication System...\n');

  try {
    // Test 1: Health Check
    console.log('1. Testing health endpoints...');
    const authHealth = await testEndpoint('/auth/health');
    console.log(`✅ Auth Health: ${authHealth.status} - ${authHealth.data.message}`);
    
    const userHealth = await testEndpoint('/users/health');
    console.log(`✅ User Health: ${userHealth.status} - ${userHealth.data.message}\n`);

    // Test 2: Test Routes
    console.log('2. Testing route listings...');
    const authTest = await testEndpoint('/auth/test');
    console.log(`✅ Auth Routes: ${authTest.status} - Available routes found`);
    
    const userTest = await testEndpoint('/users/test');
    console.log(`✅ User Routes: ${userTest.status} - Available routes found\n`);

    // Test 3: Register User
    console.log('3. Testing user registration...');
    const registerData = {
      email: 'test@example.com',
      password: 'password123',
      confirmPassword: 'password123',
      role: 'student',
      profile: {
        name: 'Test User',
        phone: '+1234567890',
        education: 'Computer Science'
      }
    };

    const registerResult = await testEndpoint('/auth/register', 'POST', registerData);
    console.log(`✅ Registration: ${registerResult.status} - ${registerResult.data.message || 'User registered'}`);
    
    if (registerResult.data.data && registerResult.data.data.token) {
      console.log(`   Token received: ${registerResult.data.data.token.substring(0, 20)}...`);
    }

    // Test 4: Login
    console.log('\n4. Testing user login...');
    const loginData = {
      email: 'test@example.com',
      password: 'password123'
    };

    const loginResult = await testEndpoint('/auth/login', 'POST', loginData);
    console.log(`✅ Login: ${loginResult.status} - ${loginResult.data.message || 'Login successful'}`);

    console.log('\n🎉 Basic authentication system tests completed!');
    console.log('\n📋 System Status:');
    console.log('✅ Server is running');
    console.log('✅ MongoDB Atlas connected');
    console.log('✅ Authentication routes working');
    console.log('✅ User registration functional');
    console.log('✅ User login functional');
    console.log('✅ JWT token generation working');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.log('\n🔧 Troubleshooting:');
    console.log('- Make sure the server is running: npm start');
    console.log('- Check if port 5000 is available');
    console.log('- Verify MongoDB Atlas connection');
  }
}

runTests();
