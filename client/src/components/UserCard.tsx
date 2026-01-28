import React, { useState } from 'react';
import axios from 'axios';
import './UserCard.css';

interface UserCardProps {
  user: {
    name: string;
    email: string;
    uuid: string;
  };
  onVerify: (country: string) => void;
  loading: boolean;
}

const UserCard: React.FC<UserCardProps> = ({ user, onVerify, loading }) => {
  const [country, setCountry] = React.useState('MEX');
  const [applicantData, setApplicantData] = useState<any>(null);
  const [statusLoading, setStatusLoading] = useState(false);

  const checkStatus = async () => {
    setStatusLoading(true);
    try {
        const response = await axios.get(`http://localhost:3000/api/kyc/applicant/external/${user.uuid}`);
        setApplicantData(response.data);
    } catch (error) {
        console.error("Error fetching status", error);
        alert("Could not fetch status (maybe user not created yet?)");
    } finally {
        setStatusLoading(false);
    }
  };

  return (
    <div className="card">
      <h2>User Profile</h2>
      <div className="info-row">
        <strong>Name:</strong> {user.name}
      </div>
      <div className="info-row">
        <strong>Email:</strong> {user.email}
      </div>
      <div className="info-row">
        <strong>UUID:</strong> <code className="uuid">{user.uuid}</code>
      </div>
      
      <div className="info-row" style={{ marginTop: '20px' }}>
        <label style={{ display: 'block', marginBottom: '5px' }}><strong>Country:</strong></label>
        <select 
            value={country} 
            onChange={(e) => setCountry(e.target.value)}
            style={{ padding: '8px', width: '100%', borderRadius: '4px', border: '1px solid #ccc' }}
        >
            <option value="MEX">Mexico (INE/Passport)</option>
            <option value="ESP">Spain (DNI/Passport)</option>
        </select>
        <small style={{ display: 'block', marginTop: '5px', color: '#666' }}>
            * This selection guides the document types shown.
        </small>
      </div>

      <button onClick={() => onVerify(country)} disabled={loading} className="verify-btn">
        {loading ? 'Processing...' : 'Verify User'}
      </button>

      <div style={{ marginTop: '15px', borderTop: '1px solid #eee', paddingTop: '15px' }}>
         <button onClick={checkStatus} disabled={statusLoading} style={{ background: '#666' }}>
            {statusLoading ? 'Checking...' : 'Check Current Status'}
         </button>
      </div>

      {applicantData && (
          <div style={{ marginTop: '15px', textAlign: 'left', background: '#f5f5f5', padding: '10px', borderRadius: '5px', fontSize: '0.9em' }}>
              <div><strong>Status:</strong> {applicantData.review?.reviewStatus}</div>
              <div><strong>Answer:</strong> {applicantData.review?.reviewResult?.reviewAnswer}</div>
              {applicantData.review?.reviewResult?.rejectLabels && (
                  <div style={{ color: 'red' }}>
                      <strong>Reject Reasons:</strong> {JSON.stringify(applicantData.review.reviewResult.rejectLabels)}
                  </div>
              )}
              <details>
                  <summary>Full Data</summary>
                  <pre>{JSON.stringify(applicantData, null, 2)}</pre>
              </details>
          </div>
      )}
    </div>
  );
};

export default UserCard;
