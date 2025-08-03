#!/usr/bin/env python3
"""
Backend API Testing for EDUZONE Live Online Class Functionality
Tests meeting management endpoints, database operations, and role-based access control
"""

import requests
import json
import uuid
from datetime import datetime, timedelta
from typing import Dict, Any, Optional
import os

# Configuration
BACKEND_URL = "https://9265b280-b3ae-4866-b207-22fd20ee47a4.preview.emergentagent.com/api"
HEADERS = {"Content-Type": "application/json"}

class TestResults:
    def __init__(self):
        self.passed = 0
        self.failed = 0
        self.errors = []
        
    def log_pass(self, test_name: str):
        self.passed += 1
        print(f"✅ PASS: {test_name}")
        
    def log_fail(self, test_name: str, error: str):
        self.failed += 1
        self.errors.append(f"{test_name}: {error}")
        print(f"❌ FAIL: {test_name} - {error}")
        
    def summary(self):
        total = self.passed + self.failed
        print(f"\n{'='*60}")
        print(f"TEST SUMMARY: {self.passed}/{total} tests passed")
        print(f"{'='*60}")
        if self.errors:
            print("FAILURES:")
            for error in self.errors:
                print(f"  - {error}")
        return self.failed == 0

class EduZoneAPITester:
    def __init__(self):
        self.results = TestResults()
        self.tokens = {}
        self.test_data = {}
        
    def make_request(self, method: str, endpoint: str, data: Dict = None, token: str = None) -> requests.Response:
        """Make HTTP request with optional authentication"""
        url = f"{BACKEND_URL}{endpoint}"
        headers = HEADERS.copy()
        
        if token:
            headers["Authorization"] = f"Bearer {token}"
            
        try:
            if method == "GET":
                response = requests.get(url, headers=headers, timeout=30)
            elif method == "POST":
                response = requests.post(url, headers=headers, json=data, timeout=30)
            elif method == "PUT":
                response = requests.put(url, headers=headers, json=data, timeout=30)
            elif method == "DELETE":
                response = requests.delete(url, headers=headers, timeout=30)
            else:
                raise ValueError(f"Unsupported method: {method}")
                
            return response
        except requests.exceptions.RequestException as e:
            raise Exception(f"Request failed: {str(e)}")
    
    def test_health_check(self):
        """Test basic API health"""
        try:
            response = self.make_request("GET", "/health")
            if response.status_code == 200:
                data = response.json()
                if data.get("status") == "healthy":
                    self.results.log_pass("API Health Check")
                else:
                    self.results.log_fail("API Health Check", f"Unexpected response: {data}")
            else:
                self.results.log_fail("API Health Check", f"Status code: {response.status_code}")
        except Exception as e:
            self.results.log_fail("API Health Check", str(e))
    
    def setup_test_users(self):
        """Create test users with different roles"""
        test_users = [
            {
                "name": "Dr. Sarah Johnson",
                "email": f"instructor_{uuid.uuid4().hex[:8]}@eduzone.com",
                "password": "SecurePass123!",
                "role": "instructor"
            },
            {
                "name": "Alex Chen",
                "email": f"student_{uuid.uuid4().hex[:8]}@eduzone.com", 
                "password": "StudentPass456!",
                "role": "student"
            },
            {
                "name": "Admin User",
                "email": f"admin_{uuid.uuid4().hex[:8]}@eduzone.com",
                "password": "AdminPass789!",
                "role": "admin"
            }
        ]
        
        for user_data in test_users:
            try:
                response = self.make_request("POST", "/auth/register", user_data)
                if response.status_code == 200:
                    result = response.json()
                    self.tokens[user_data["role"]] = result["token"]
                    self.test_data[f"{user_data['role']}_user"] = result["user"]
                    self.results.log_pass(f"Create {user_data['role']} user")
                else:
                    self.results.log_fail(f"Create {user_data['role']} user", f"Status: {response.status_code}")
            except Exception as e:
                self.results.log_fail(f"Create {user_data['role']} user", str(e))
    
    def setup_test_course(self):
        """Create a test course for meeting tests"""
        course_data = {
            "title": "Advanced Machine Learning Masterclass",
            "description": "Comprehensive course covering deep learning, neural networks, and AI applications in real-world scenarios.",
            "category": "Technology",
            "thumbnail_url": "https://example.com/ml-course.jpg",
            "price": 199.99,
            "level": "advanced",
            "duration_hours": 40,
            "lessons": [
                {
                    "title": "Introduction to Neural Networks",
                    "description": "Understanding the basics of neural networks",
                    "youtube_url": "https://youtube.com/watch?v=example1",
                    "duration_minutes": 45,
                    "order": 1
                }
            ]
        }
        
        try:
            response = self.make_request("POST", "/courses", course_data, self.tokens.get("instructor"))
            if response.status_code == 200:
                result = response.json()
                self.test_data["course_id"] = result["course_id"]
                self.results.log_pass("Create test course")
                
                # Enroll student in the course
                enrollment_data = {
                    "course_id": self.test_data["course_id"],
                    "package_type": "premium"
                }
                enroll_response = self.make_request("POST", f"/courses/{self.test_data['course_id']}/enroll", 
                                                  enrollment_data, self.tokens.get("student"))
                if enroll_response.status_code == 200:
                    self.results.log_pass("Enroll student in course")
                else:
                    self.results.log_fail("Enroll student in course", f"Status: {enroll_response.status_code}")
            else:
                self.results.log_fail("Create test course", f"Status: {response.status_code}")
        except Exception as e:
            self.results.log_fail("Create test course", str(e))
    
    def test_create_meeting(self):
        """Test meeting creation endpoint"""
        if not self.test_data.get("course_id"):
            self.results.log_fail("Create meeting", "No test course available")
            return
            
        meeting_data = {
            "course_id": self.test_data["course_id"],
            "title": "Live Q&A Session - Neural Networks Deep Dive",
            "description": "Interactive session covering advanced neural network concepts with live coding examples",
            "platform": "zoom",
            "meeting_type": "scheduled",
            "start_time": (datetime.utcnow() + timedelta(days=1)).isoformat(),
            "duration_minutes": 90,
            "timezone": "UTC",
            "meeting_password": "ML2024!",
            "waiting_room": True,
            "auto_record": True,
            "allow_join_before_host": False
        }
        
        try:
            # Test instructor can create meeting
            response = self.make_request("POST", "/meetings", meeting_data, self.tokens.get("instructor"))
            if response.status_code == 200:
                result = response.json()
                self.test_data["meeting_id"] = result["meeting_id"]
                self.test_data["meeting_url"] = result["meeting_url"]
                self.results.log_pass("Instructor create meeting")
                
                # Verify meeting URL format
                if "zoom.com" in result["meeting_url"] and "zoom_" in result["meeting_url"]:
                    self.results.log_pass("Meeting URL format validation")
                else:
                    self.results.log_fail("Meeting URL format validation", f"Invalid URL: {result['meeting_url']}")
            else:
                self.results.log_fail("Instructor create meeting", f"Status: {response.status_code}")
                
            # Test student cannot create meeting
            student_response = self.make_request("POST", "/meetings", meeting_data, self.tokens.get("student"))
            if student_response.status_code == 403:
                self.results.log_pass("Student cannot create meeting (access control)")
            else:
                self.results.log_fail("Student cannot create meeting (access control)", 
                                    f"Expected 403, got {student_response.status_code}")
                
        except Exception as e:
            self.results.log_fail("Create meeting", str(e))
    
    def test_get_meetings(self):
        """Test get meetings endpoint"""
        try:
            # Test instructor can see their meetings
            response = self.make_request("GET", "/meetings", token=self.tokens.get("instructor"))
            if response.status_code == 200:
                result = response.json()
                meetings = result.get("meetings", [])
                if len(meetings) > 0:
                    self.results.log_pass("Instructor get meetings")
                    
                    # Verify meeting data structure
                    meeting = meetings[0]
                    required_fields = ["id", "title", "platform", "start_time", "course_id", "meeting_url"]
                    if all(field in meeting for field in required_fields):
                        self.results.log_pass("Meeting data structure validation")
                    else:
                        missing = [f for f in required_fields if f not in meeting]
                        self.results.log_fail("Meeting data structure validation", f"Missing fields: {missing}")
                else:
                    self.results.log_fail("Instructor get meetings", "No meetings returned")
            else:
                self.results.log_fail("Instructor get meetings", f"Status: {response.status_code}")
                
            # Test student can see enrolled course meetings
            student_response = self.make_request("GET", "/meetings", token=self.tokens.get("student"))
            if student_response.status_code == 200:
                result = student_response.json()
                meetings = result.get("meetings", [])
                if len(meetings) > 0:
                    self.results.log_pass("Student get enrolled meetings")
                else:
                    self.results.log_fail("Student get enrolled meetings", "No meetings returned for enrolled student")
            else:
                self.results.log_fail("Student get enrolled meetings", f"Status: {student_response.status_code}")
                
        except Exception as e:
            self.results.log_fail("Get meetings", str(e))
    
    def test_get_specific_meeting(self):
        """Test get specific meeting endpoint"""
        if not self.test_data.get("meeting_id"):
            self.results.log_fail("Get specific meeting", "No test meeting available")
            return
            
        try:
            # Test instructor can access their meeting
            response = self.make_request("GET", f"/meetings/{self.test_data['meeting_id']}", 
                                       token=self.tokens.get("instructor"))
            if response.status_code == 200:
                result = response.json()
                if result.get("id") == self.test_data["meeting_id"]:
                    self.results.log_pass("Instructor get specific meeting")
                    
                    # Check if participants are included
                    if "participants" in result:
                        self.results.log_pass("Meeting participants included")
                    else:
                        self.results.log_fail("Meeting participants included", "Participants not in response")
                else:
                    self.results.log_fail("Instructor get specific meeting", "Wrong meeting returned")
            else:
                self.results.log_fail("Instructor get specific meeting", f"Status: {response.status_code}")
                
            # Test enrolled student can access meeting
            student_response = self.make_request("GET", f"/meetings/{self.test_data['meeting_id']}", 
                                                token=self.tokens.get("student"))
            if student_response.status_code == 200:
                self.results.log_pass("Enrolled student get meeting")
            else:
                self.results.log_fail("Enrolled student get meeting", f"Status: {student_response.status_code}")
                
        except Exception as e:
            self.results.log_fail("Get specific meeting", str(e))
    
    def test_update_meeting(self):
        """Test update meeting endpoint"""
        if not self.test_data.get("meeting_id"):
            self.results.log_fail("Update meeting", "No test meeting available")
            return
            
        update_data = {
            "course_id": self.test_data["course_id"],
            "title": "Updated: Advanced Neural Networks Workshop",
            "description": "Updated description with new agenda and materials",
            "platform": "teams",
            "meeting_type": "scheduled",
            "start_time": (datetime.utcnow() + timedelta(days=2)).isoformat(),
            "duration_minutes": 120,
            "timezone": "UTC",
            "meeting_password": "UpdatedPass2024!",
            "waiting_room": False,
            "auto_record": True,
            "allow_join_before_host": True
        }
        
        try:
            # Test instructor can update their meeting
            response = self.make_request("PUT", f"/meetings/{self.test_data['meeting_id']}", 
                                       update_data, self.tokens.get("instructor"))
            if response.status_code == 200:
                self.results.log_pass("Instructor update meeting")
            else:
                self.results.log_fail("Instructor update meeting", f"Status: {response.status_code}")
                
            # Test student cannot update meeting
            student_response = self.make_request("PUT", f"/meetings/{self.test_data['meeting_id']}", 
                                                update_data, self.tokens.get("student"))
            if student_response.status_code == 403:
                self.results.log_pass("Student cannot update meeting (access control)")
            else:
                self.results.log_fail("Student cannot update meeting (access control)", 
                                    f"Expected 403, got {student_response.status_code}")
                
        except Exception as e:
            self.results.log_fail("Update meeting", str(e))
    
    def test_join_meeting(self):
        """Test join meeting endpoint"""
        if not self.test_data.get("meeting_id"):
            self.results.log_fail("Join meeting", "No test meeting available")
            return
            
        try:
            # Test enrolled student can join meeting
            response = self.make_request("POST", f"/meetings/{self.test_data['meeting_id']}/join", 
                                       token=self.tokens.get("student"))
            if response.status_code == 200:
                result = response.json()
                required_fields = ["meeting_url", "meeting_id", "platform"]
                if all(field in result for field in required_fields):
                    self.results.log_pass("Student join meeting")
                else:
                    missing = [f for f in required_fields if f not in result]
                    self.results.log_fail("Student join meeting", f"Missing fields: {missing}")
            else:
                self.results.log_fail("Student join meeting", f"Status: {response.status_code}")
                
            # Test instructor can join their meeting
            instructor_response = self.make_request("POST", f"/meetings/{self.test_data['meeting_id']}/join", 
                                                  token=self.tokens.get("instructor"))
            if instructor_response.status_code == 200:
                self.results.log_pass("Instructor join meeting")
            else:
                self.results.log_fail("Instructor join meeting", f"Status: {instructor_response.status_code}")
                
        except Exception as e:
            self.results.log_fail("Join meeting", str(e))
    
    def test_course_meetings(self):
        """Test get meetings for specific course"""
        if not self.test_data.get("course_id"):
            self.results.log_fail("Get course meetings", "No test course available")
            return
            
        try:
            # Test instructor can get course meetings
            response = self.make_request("GET", f"/courses/{self.test_data['course_id']}/meetings", 
                                       token=self.tokens.get("instructor"))
            if response.status_code == 200:
                result = response.json()
                meetings = result.get("meetings", [])
                if len(meetings) > 0:
                    self.results.log_pass("Instructor get course meetings")
                    
                    # Verify all meetings belong to the course
                    if all(m.get("course_id") == self.test_data["course_id"] for m in meetings):
                        self.results.log_pass("Course meetings filtering")
                    else:
                        self.results.log_fail("Course meetings filtering", "Wrong course meetings returned")
                else:
                    self.results.log_fail("Instructor get course meetings", "No meetings returned")
            else:
                self.results.log_fail("Instructor get course meetings", f"Status: {response.status_code}")
                
            # Test enrolled student can get course meetings
            student_response = self.make_request("GET", f"/courses/{self.test_data['course_id']}/meetings", 
                                                token=self.tokens.get("student"))
            if student_response.status_code == 200:
                self.results.log_pass("Enrolled student get course meetings")
            else:
                self.results.log_fail("Enrolled student get course meetings", f"Status: {student_response.status_code}")
                
        except Exception as e:
            self.results.log_fail("Get course meetings", str(e))
    
    def test_platform_integration_placeholder(self):
        """Test the create_platform_meeting placeholder function"""
        try:
            # This is tested indirectly through meeting creation
            # Verify that meeting URLs are generated correctly for different platforms
            
            # Test Zoom meeting creation
            zoom_meeting = {
                "course_id": self.test_data["course_id"],
                "title": "Zoom Test Meeting",
                "platform": "zoom",
                "meeting_type": "scheduled",
                "start_time": (datetime.utcnow() + timedelta(hours=1)).isoformat(),
                "duration_minutes": 60
            }
            
            zoom_response = self.make_request("POST", "/meetings", zoom_meeting, self.tokens.get("instructor"))
            if zoom_response.status_code == 200:
                result = zoom_response.json()
                if "zoom.com" in result["meeting_url"] and "zoom_" in result["meeting_url"]:
                    self.results.log_pass("Zoom platform integration placeholder")
                else:
                    self.results.log_fail("Zoom platform integration placeholder", f"Invalid Zoom URL: {result['meeting_url']}")
            else:
                self.results.log_fail("Zoom platform integration placeholder", f"Status: {zoom_response.status_code}")
                
            # Test Teams meeting creation
            teams_meeting = {
                "course_id": self.test_data["course_id"],
                "title": "Teams Test Meeting",
                "platform": "teams",
                "meeting_type": "scheduled",
                "start_time": (datetime.utcnow() + timedelta(hours=2)).isoformat(),
                "duration_minutes": 60
            }
            
            teams_response = self.make_request("POST", "/meetings", teams_meeting, self.tokens.get("instructor"))
            if teams_response.status_code == 200:
                result = teams_response.json()
                if "teams.com" in result["meeting_url"] and "teams_" in result["meeting_url"]:
                    self.results.log_pass("Teams platform integration placeholder")
                else:
                    self.results.log_fail("Teams platform integration placeholder", f"Invalid Teams URL: {result['meeting_url']}")
            else:
                self.results.log_fail("Teams platform integration placeholder", f"Status: {teams_response.status_code}")
                
        except Exception as e:
            self.results.log_fail("Platform integration placeholder", str(e))
    
    def test_error_handling(self):
        """Test error handling for invalid requests"""
        try:
            # Test invalid meeting ID
            response = self.make_request("GET", "/meetings/invalid-id", token=self.tokens.get("instructor"))
            if response.status_code == 404:
                self.results.log_pass("Invalid meeting ID error handling")
            else:
                self.results.log_fail("Invalid meeting ID error handling", f"Expected 404, got {response.status_code}")
                
            # Test unauthorized access
            unauth_response = self.make_request("GET", "/meetings")
            if unauth_response.status_code == 403:
                self.results.log_pass("Unauthorized access error handling")
            else:
                self.results.log_fail("Unauthorized access error handling", f"Expected 403, got {unauth_response.status_code}")
                
            # Test invalid meeting data
            invalid_meeting = {
                "course_id": "invalid-course",
                "title": "",  # Empty title
                "platform": "invalid-platform",
                "duration_minutes": -1  # Invalid duration
            }
            
            invalid_response = self.make_request("POST", "/meetings", invalid_meeting, self.tokens.get("instructor"))
            if invalid_response.status_code in [400, 422]:
                self.results.log_pass("Invalid meeting data error handling")
            else:
                self.results.log_fail("Invalid meeting data error handling", f"Expected 400/422, got {invalid_response.status_code}")
                
        except Exception as e:
            self.results.log_fail("Error handling", str(e))
    
    def test_delete_meeting(self):
        """Test delete meeting endpoint (run last to clean up)"""
        if not self.test_data.get("meeting_id"):
            self.results.log_fail("Delete meeting", "No test meeting available")
            return
            
        try:
            # Test student cannot delete meeting
            student_response = self.make_request("DELETE", f"/meetings/{self.test_data['meeting_id']}", 
                                                token=self.tokens.get("student"))
            if student_response.status_code == 403:
                self.results.log_pass("Student cannot delete meeting (access control)")
            else:
                self.results.log_fail("Student cannot delete meeting (access control)", 
                                    f"Expected 403, got {student_response.status_code}")
                
            # Test instructor can delete their meeting
            response = self.make_request("DELETE", f"/meetings/{self.test_data['meeting_id']}", 
                                       token=self.tokens.get("instructor"))
            if response.status_code == 200:
                self.results.log_pass("Instructor delete meeting")
                
                # Verify meeting is deleted
                get_response = self.make_request("GET", f"/meetings/{self.test_data['meeting_id']}", 
                                               token=self.tokens.get("instructor"))
                if get_response.status_code == 404:
                    self.results.log_pass("Meeting deletion verification")
                else:
                    self.results.log_fail("Meeting deletion verification", "Meeting still exists after deletion")
            else:
                self.results.log_fail("Instructor delete meeting", f"Status: {response.status_code}")
                
        except Exception as e:
            self.results.log_fail("Delete meeting", str(e))
    
    def run_all_tests(self):
        """Run all tests in sequence"""
        print("🚀 Starting EDUZONE Live Online Class Backend API Tests")
        print(f"Testing against: {BACKEND_URL}")
        print("="*60)
        
        # Basic setup tests
        self.test_health_check()
        self.setup_test_users()
        self.setup_test_course()
        
        # Meeting functionality tests
        self.test_create_meeting()
        self.test_get_meetings()
        self.test_get_specific_meeting()
        self.test_update_meeting()
        self.test_join_meeting()
        self.test_course_meetings()
        
        # Integration and error handling tests
        self.test_platform_integration_placeholder()
        self.test_error_handling()
        
        # Cleanup test (run last)
        self.test_delete_meeting()
        
        # Print final results
        success = self.results.summary()
        return success

if __name__ == "__main__":
    tester = EduZoneAPITester()
    success = tester.run_all_tests()
    
    if success:
        print("\n🎉 All tests passed! Live online class functionality is working correctly.")
        exit(0)
    else:
        print(f"\n⚠️  {tester.results.failed} test(s) failed. Check the errors above.")
        exit(1)