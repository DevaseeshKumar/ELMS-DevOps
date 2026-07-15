import React from 'react';
import styled from 'styled-components';
import { FaEnvelope, FaComments, FaBug } from 'react-icons/fa';

const Card = () => {
  return (
    <StyledWrapper>
      <div className="card">
        <div className="background" />

        {/* ELMS Text Logo */}
        <div className="logo">
          <span className="logo-text">HELP</span>
        </div>

        {/* Email */}
        <a href="/email-support" className="box box1" title="Email Support">
          <span className="icon"><FaEnvelope className="text-white hover:text-cyan-200 transition-colors" /></span>
        </a>

        {/* Contact Us */}
        <a href="/support" className="box box2" title="Contact Us">
          <span className="icon"><FaComments className="text-white hover:text-cyan-200 transition-colors" /></span>
        </a>

        {/* Report Bug */}
        <a href="/report-bug" className="box box3" title="Report a Bug">
          <span className="icon"><FaBug className="text-white hover:text-cyan-200 transition-colors" /></span>
        </a>

        <div className="box box4" />
      </div>
    </StyledWrapper>
  );
};

const StyledWrapper = styled.div`
  .card {
    position: relative;
    width: 220px;
    height: 220px;
    background: #1e293b;
    border-radius: 32px;
    overflow: hidden;
    box-shadow: rgba(0, 0, 0, 0.2) 0px 10px 30px 0px;
    transition: all 0.5s cubic-bezier(0.4, 0, 0.2, 1);
    border: 1px solid rgba(255, 255, 255, 0.1);
  }

  .background {
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 100% 107%, #ff89cc 0%, #9cb8ec 30%, #00ffee 60%, #62c2fe 100%);
    opacity: 0.9;
  }

  .logo {
    position: absolute;
    right: 50%;
    bottom: 50%;
    transform: translate(50%, 50%);
    transition: all 0.5s cubic-bezier(0.4, 0, 0.2, 1);
    z-index: 1;
  }

  .logo-text {
    font-size: 24px;
    font-weight: 800;
    color: white;
    font-family: 'Outfit', 'Inter', sans-serif;
    letter-spacing: 3px;
    text-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
  }

  .icon {
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    transition: all 0.3s ease;
  }

  .box {
    position: absolute;
    background: rgba(255, 255, 255, 0.25);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    border-top: 2px solid rgba(255, 255, 255, 0.6);
    border-right: 2px solid rgba(255, 255, 255, 0.6);
    border-radius: 0 32px 0 0;
    box-shadow: rgba(0, 0, 0, 0.15) -5px 5px 20px 0px;
    transform-origin: bottom left;
    transition: all 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.15);
    z-index: 2;
  }

  .box1 {
    width: 75%;
    height: 75%;
    bottom: -75%;
    left: -75%;
  }

  .box1 .icon {
    position: absolute;
    top: 16px;
    right: 16px;
    font-size: 22px;
  }

  .box2 {
    width: 53%;
    height: 53%;
    bottom: -53%;
    left: -53%;
    transition-delay: 0.1s;
  }

  .box2 .icon {
    position: absolute;
    top: 14px;
    right: 14px;
    font-size: 20px;
  }

  .box3 {
    width: 32%;
    height: 32%;
    bottom: -32%;
    left: -32%;
    transition-delay: 0.2s;
  }

  .box3 .icon {
    position: absolute;
    top: 10px;
    right: 10px;
    font-size: 16px;
  }

  .box4 {
    width: 12%;
    height: 12%;
    bottom: -12%;
    left: -12%;
    transition-delay: 0.3s;
    background: rgba(255, 255, 255, 0.4);
  }

  .card:hover {
    transform: translateY(-5px) scale(1.03);
    box-shadow: rgba(0, 0, 0, 0.3) 0px 20px 40px 0px;
  }

  .card:hover .box {
    bottom: -1px;
    left: -1px;
  }

  .card:hover .logo {
    transform: translate(0, 0);
    bottom: 24px;
    right: 24px;
  }

  .box:hover {
    background: rgba(255, 255, 255, 0.45);
  }

  .box:hover .icon {
    transform: scale(1.25);
    color: #0e7490; /* cyan-700 color */
  }
`;

export default Card;
