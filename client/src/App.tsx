import { useState } from 'react';
import axios from 'axios';
import SumsubWebSdk from '@sumsub/websdk-react';
import UserCard from './components/UserCard';
import './App.css';

// Hardcoded user data
const TEST_USER = {
  name: 'Ian Axel',
  email: 'ian@example.com',
  uuid: '019c00f5-265d-75dd-8449-05144cbb3e39'
};

function App() {
  const [loading, setLoading] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [selectedCountry, setSelectedCountry] = useState('MX');

  const handleVerify = async (country: string) => {
    setLoading(true);
    setSelectedCountry(country);
    try {
      // Call backend to init KYC
      const response = await axios.post('http://localhost:3000/api/kyc/init', {
        externalUserId: TEST_USER.uuid,
        country: country
      });

      console.log('Backend Response:', response.data);
      
      const token = response.data.token;
      if (token) {
        setAccessToken(token);
      } else {
        alert('No access token received from backend. Check console/logs.');
      }
    } catch (error) {
      console.error('Error starting verification:', error);
      alert('Failed to start verification. See console.');
    } finally {
      setLoading(false);
    }
  };

  const expirationHandler = async () => {
    // Handler to refresh token if needed - simple re-init for this POC
    try {
        const response = await axios.post('http://localhost:3000/api/kyc/init', {
            externalUserId: TEST_USER.uuid
        });
        return response.data.token;
    } catch (error) {
        console.error("Token refresh failed", error);
        throw error;
    }
  };

  const config = {
      // lang: 'es-MX', // Optional: Set language
      // email: TEST_USER.email, // Optional: Pre-fill email
      // mobile: '...' // Optional: Pre-fill phone
      country: selectedCountry // Pre-select country based on user choice
  };

  const options = {
      // addViewportTag: false, 
      // adaptIframeHeight: true
  };

  const errorHandler = (data: any) => console.log('Sumsub Error:', data);

  const messageHandler = (type: string, payload: any) => {
    console.log('Sumsub Message:', type, payload);
  };

  return (
    <div className="app-container">
      <h1>KYC Proof of Concept</h1>
      
      {!accessToken ? (
        <UserCard 
          user={TEST_USER} 
          onVerify={handleVerify} 
          loading={loading} 
        />
      ) : (
        <div className="sdk-container">
            <button className="back-btn" onClick={() => setAccessToken(null)}>
                &larr; Back to Profile
            </button>
            <SumsubWebSdk
                accessToken={accessToken}
                expirationHandler={expirationHandler}
                config={config}
                options={options}
                onError={errorHandler}
                onMessage={messageHandler}
            />
        </div>
      )}
    </div>
  );
}

export default App;
