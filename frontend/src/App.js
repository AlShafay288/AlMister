import React, { useState, useEffect, createContext, useContext } from 'react';
import './App.css';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Badge } from './components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './components/ui/dialog';
import { Progress } from './components/ui/progress';
import { Avatar, AvatarFallback, AvatarImage } from './components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Clock, Users, Star, Play, BookOpen, Trophy, DollarSign, User, LogOut, Menu, X, Search, Filter, CheckCircle, PlayCircle, Book, Award, Video, Calendar, CalendarPlus, ExternalLink, Trash2 } from 'lucide-react';

// Context for authentication
const AuthContext = createContext();

const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));

  useEffect(() => {
    if (token) {
      // Decode token to get user info (simplified)
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setUser({
          id: payload.user_id,
          email: payload.email,
          role: payload.role
        });
      } catch (error) {
        localStorage.removeItem('token');
        setToken(null);
      }
    }
  }, [token]);

  const login = (userData, userToken) => {
    setUser(userData);
    setToken(userToken);
    localStorage.setItem('token', userToken);
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('token');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

// API utility
const api = {
  baseURL: process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001',
  
  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const token = localStorage.getItem('token');
    
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
      ...options,
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.detail || 'API request failed');
      }
      
      return data;
    } catch (error) {
      console.error('API Error:', error);
      throw error;
    }
  },

  // Auth endpoints
  register: (userData) => api.request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(userData),
  }),

  login: (credentials) => api.request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  }),

  // Course endpoints
  getCourses: (filters = {}) => {
    const params = new URLSearchParams(filters);
    return api.request(`/api/courses?${params}`);
  },

  getCourse: (courseId) => api.request(`/api/courses/${courseId}`),

  createCourse: (courseData) => api.request('/api/courses', {
    method: 'POST',
    body: JSON.stringify(courseData),
  }),

  getMyCourses: () => api.request('/api/my-courses'),

  // Payment endpoints
  createCheckout: (checkoutData) => api.request('/api/payments/checkout', {
    method: 'POST',
    body: JSON.stringify(checkoutData),
  }),

  checkPaymentStatus: (sessionId) => api.request(`/api/payments/status/${sessionId}`),

  // Analytics
  getDashboard: () => api.request('/api/analytics/dashboard'),

  // Meeting endpoints
  createMeeting: (meetingData) => api.request('/api/meetings', {
    method: 'POST',
    body: JSON.stringify(meetingData),
  }),

  getMeetings: (courseId) => {
    const params = courseId ? `?course_id=${courseId}` : '';
    return api.request(`/api/meetings${params}`);
  },

  getMeeting: (meetingId) => api.request(`/api/meetings/${meetingId}`),

  updateMeeting: (meetingId, meetingData) => api.request(`/api/meetings/${meetingId}`, {
    method: 'PUT',
    body: JSON.stringify(meetingData),
  }),

  deleteMeeting: (meetingId) => api.request(`/api/meetings/${meetingId}`, {
    method: 'DELETE',
  }),

  joinMeeting: (meetingId) => api.request(`/api/meetings/${meetingId}/join`, {
    method: 'POST',
  }),

  getCourseMeetings: (courseId) => api.request(`/api/courses/${courseId}/meetings`),
};

// Header Component
const Header = ({ onAuthClick }) => {
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="bg-white shadow-lg border-b sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-lg flex items-center justify-center">
                <BookOpen className="h-5 w-5 text-white" />
              </div>
              <span className="text-xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                EDUZONE
              </span>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-8">
            <a href="#courses" className="text-gray-700 hover:text-indigo-600 transition-colors font-medium">Courses</a>
            <a href="#about" className="text-gray-700 hover:text-indigo-600 transition-colors font-medium">About</a>
            <a href="#pricing" className="text-gray-700 hover:text-indigo-600 transition-colors font-medium">Pricing</a>
          </nav>

          {/* User Menu */}
          <div className="hidden md:flex items-center space-x-4">
            {user ? (
              <div className="flex items-center space-x-4">
                <span className="text-sm text-gray-600">Hi, {user.email}</span>
                <Button variant="outline" size="sm" onClick={logout}>
                  <LogOut className="h-4 w-4 mr-1" />
                  Logout
                </Button>
              </div>
            ) : (
              <Button onClick={onAuthClick} className="bg-indigo-600 hover:bg-indigo-700">
                Sign In
              </Button>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t bg-white absolute left-0 right-0 shadow-lg">
            <div className="px-4 py-4 space-y-4">
              <a href="#courses" className="block text-gray-700 hover:text-indigo-600 font-medium">Courses</a>
              <a href="#about" className="block text-gray-700 hover:text-indigo-600 font-medium">About</a>
              <a href="#pricing" className="block text-gray-700 hover:text-indigo-600 font-medium">Pricing</a>
              {user ? (
                <div className="space-y-2">
                  <div className="text-sm text-gray-600">Hi, {user.email}</div>
                  <Button variant="outline" size="sm" onClick={logout} className="w-full">
                    <LogOut className="h-4 w-4 mr-1" />
                    Logout
                  </Button>
                </div>
              ) : (
                <Button onClick={onAuthClick} className="w-full bg-indigo-600 hover:bg-indigo-700">
                  Sign In
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
};

// Hero Section
const HeroSection = ({ onAuthClick }) => {
  return (
    <section className="bg-gradient-to-br from-indigo-50 via-white to-purple-50 py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-8">
            <div className="space-y-4">
              <h1 className="text-5xl lg:text-6xl font-bold leading-tight">
                <span className="bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent">
                  Learn
                </span>{' '}
                <span className="text-gray-900">Without Limits</span>
              </h1>
              <p className="text-xl text-gray-600 leading-relaxed">
                Discover thousands of courses from expert instructors. Build skills that matter in today's world with our interactive learning platform.
              </p>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-4">
              <Button 
                size="lg" 
                onClick={onAuthClick}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-4 text-lg"
              >
                Start Learning Today
              </Button>
              <Button variant="outline" size="lg" className="px-8 py-4 text-lg">
                Explore Courses
              </Button>
            </div>

            <div className="flex items-center space-x-8 text-sm text-gray-600">
              <div className="flex items-center space-x-2">
                <Users className="h-5 w-5" />
                <span>50,000+ Students</span>
              </div>
              <div className="flex items-center space-x-2">
                <BookOpen className="h-5 w-5" />
                <span>1,000+ Courses</span>
              </div>
              <div className="flex items-center space-x-2">
                <Award className="h-5 w-5" />
                <span>Expert Instructors</span>
              </div>
            </div>
          </div>

          <div className="relative">
            <img 
              src="https://images.unsplash.com/photo-1501504905252-473c47e087f8?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2NzR8MHwxfHNlYXJjaHwxfHxvbmxpbmUlMjBlZHVjYXRpb258ZW58MHx8fHwxNzU0MjI5NDMxfDA&ixlib=rb-4.1.0&q=85"
              alt="Learning Experience"
              className="rounded-2xl shadow-2xl"
            />
            <div className="absolute -bottom-6 -left-6 bg-white p-4 rounded-xl shadow-lg">
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                  <CheckCircle className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <div className="font-semibold text-gray-900">Course Completed!</div>
                  <div className="text-sm text-gray-600">+50 XP earned</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

// Course Grid Component
const CourseGrid = ({ courses, onCourseSelect, onEnroll }) => {
  if (!courses || courses.length === 0) {
    return (
      <div className="text-center py-12">
        <BookOpen className="h-16 w-16 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-600">No courses found</h3>
        <p className="text-gray-500">Try adjusting your filters or check back later.</p>
      </div>
    );
  }

  const getLevelColor = (level) => {
    switch (level.toLowerCase()) {
      case 'beginner': return 'bg-green-100 text-green-800';
      case 'intermediate': return 'bg-yellow-100 text-yellow-800';
      case 'advanced': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
      {courses.map((course) => (
        <Card key={course.id} className="group hover:shadow-xl transition-all duration-300 overflow-hidden">
          <div className="aspect-video relative overflow-hidden">
            <img 
              src={course.thumbnail_url || "https://images.unsplash.com/photo-1522071820081-009f0129c71c?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDQ2NDJ8MHwxfHNlYXJjaHwxfHxzdHVkZW50cyUyMHN0dWR5aW5nfGVufDB8fHx8MTc1NDIyOTQzNnww&ixlib=rb-4.1.0&q=85"}
              alt={course.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-300 flex items-center justify-center">
              <PlayCircle className="h-12 w-12 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            </div>
          </div>
          
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between mb-2">
              <Badge className={getLevelColor(course.level)}>
                {course.level}
              </Badge>
              <div className="flex items-center space-x-1 text-sm text-gray-600">
                <Star className="h-4 w-4 text-yellow-400 fill-current" />
                <span>4.8</span>
              </div>
            </div>
            
            <CardTitle className="line-clamp-2 group-hover:text-indigo-600 transition-colors">
              {course.title}
            </CardTitle>
            
            <div className="flex items-center text-sm text-gray-600 space-x-4">
              <div className="flex items-center space-x-1">
                <User className="h-4 w-4" />
                <span>{course.instructor_name}</span>
              </div>
              <div className="flex items-center space-x-1">
                <Clock className="h-4 w-4" />
                <span>{course.duration_hours}h</span>
              </div>
            </div>
          </CardHeader>

          <CardContent className="pb-4">
            <p className="text-gray-600 text-sm line-clamp-2 mb-4">
              {course.description}
            </p>
            
            {course.enrollment && (
              <div className="mb-4">
                <div className="flex items-center justify-between text-sm mb-2">
                  <span className="text-gray-600">Progress</span>
                  <span className="font-medium">{course.enrollment.progress}%</span>
                </div>
                <Progress value={course.enrollment.progress} className="h-2" />
              </div>
            )}
          </CardContent>

          <CardFooter className="pt-0">
            <div className="flex items-center justify-between w-full">
              <div className="text-2xl font-bold text-indigo-600">
                ${course.price}
              </div>
              
              {course.enrollment ? (
                <Button onClick={() => onCourseSelect(course)} className="bg-green-600 hover:bg-green-700">
                  Continue Learning
                </Button>
              ) : (
                <Button onClick={() => onEnroll(course)} className="bg-indigo-600 hover:bg-indigo-700">
                  Enroll Now
                </Button>
              )}
            </div>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
};

// Auth Modal Component
const AuthModal = ({ isOpen, onClose }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student'
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isLogin) {
        const response = await api.login({
          email: formData.email,
          password: formData.password
        });
        login(response.user, response.token);
        onClose();
      } else {
        const response = await api.register(formData);
        login(response.user, response.token);
        onClose();
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isLogin ? 'Sign in to EDUZONE' : 'Create your account'}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded">
              {error}
            </div>
          )}

          {!isLogin && (
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                required={!isLogin}
                placeholder="Enter your full name"
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleInputChange}
              required
              placeholder="Enter your email"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              value={formData.password}
              onChange={handleInputChange}
              required
              placeholder="Enter your password"
            />
          </div>

          {!isLogin && (
            <div className="space-y-2">
              <Label htmlFor="role">Role</Label>
              <Select value={formData.role || "student"} onValueChange={(value) => setFormData({...formData, role: value})}>
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="student">Student</SelectItem>
                  <SelectItem value="instructor">Instructor</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Loading...' : (isLogin ? 'Sign In' : 'Create Account')}
          </Button>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setIsLogin(!isLogin)}
              className="text-sm text-indigo-600 hover:text-indigo-500"
            >
              {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

// Course Detail Modal
const CourseDetailModal = ({ course, isOpen, onClose, onEnroll }) => {
  if (!course) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">{course.title}</DialogTitle>
        </DialogHeader>
        
        <div className="grid md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-6">
            <div className="aspect-video rounded-lg overflow-hidden">
              <img 
                src={course.thumbnail_url}
                alt={course.title}
                className="w-full h-full object-cover"
              />
            </div>
            
            <div>
              <h3 className="text-lg font-semibold mb-2">About This Course</h3>
              <p className="text-gray-600">{course.description}</p>
            </div>
            
            {course.lessons && course.lessons.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold mb-4">Course Content</h3>
                <div className="space-y-2">
                  {course.lessons.map((lesson, index) => (
                    <div key={index} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                      <Play className="h-5 w-5 text-indigo-600" />
                      <div className="flex-1">
                        <div className="font-medium">{lesson.title}</div>
                        <div className="text-sm text-gray-600">{lesson.duration_minutes} min</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-xl">Course Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Price</span>
                  <span className="text-2xl font-bold text-indigo-600">${course.price}</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Level</span>
                  <Badge className="capitalize">{course.level}</Badge>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Duration</span>
                  <span>{course.duration_hours} hours</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">Instructor</span>
                  <span>{course.instructor_name}</span>
                </div>
                
                <Button 
                  onClick={() => onEnroll(course)} 
                  className="w-full bg-indigo-600 hover:bg-indigo-700"
                  size="lg"
                >
                  Enroll Now
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// Admin User Management Component
const AdminUserManagement = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userModalOpen, setUserModalOpen] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await api.request('/api/admin/users');
      setUsers(response.users);
    } catch (error) {
      console.error('Failed to fetch users:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const updateUserRole = async (userId, newRole) => {
    try {
      await api.request(`/api/admin/users/${userId}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role: newRole })
      });
      fetchUsers(); // Refresh list
    } catch (error) {
      alert('Failed to update user role: ' + error.message);
    }
  };

  const deleteUser = async (userId) => {
    if (!window.confirm('Are you sure you want to delete this user?')) return;
    
    try {
      await api.request(`/api/admin/users/${userId}`, { method: 'DELETE' });
      fetchUsers(); // Refresh list
    } catch (error) {
      alert('Failed to delete user: ' + error.message);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
        <p className="mt-4 text-gray-600">Loading users...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">User Management</h2>
        <div className="text-sm text-gray-600">
          Total Users: {users.length}
        </div>
      </div>

      <div className="grid gap-6">
        {users.map((user) => (
          <Card key={user.id} className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={`https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&size=48`} />
                  <AvatarFallback>{user.name.charAt(0).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="font-semibold text-lg">{user.name}</h3>
                  <p className="text-gray-600">{user.email}</p>
                  <div className="flex items-center space-x-2 mt-1">
                    <Badge className={
                      user.role === 'admin' ? 'bg-red-100 text-red-800' :
                      user.role === 'instructor' ? 'bg-blue-100 text-blue-800' :
                      'bg-green-100 text-green-800'
                    }>
                      {user.role}
                    </Badge>
                    <span className="text-sm text-gray-500">
                      Joined: {new Date(user.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Select
                  value={user.role}
                  onValueChange={(newRole) => updateUserRole(user.id, newRole)}
                >
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="student">Student</SelectItem>
                    <SelectItem value="instructor">Instructor</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
                
                <Button
                  onClick={() => deleteUser(user.id)}
                  variant="outline"
                  size="sm"
                  className="text-red-600 hover:text-red-800"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

// Admin Analytics Component
const AdminAnalytics = () => {
  const [analytics, setAnalytics] = useState({
    totalUsers: 0,
    totalCourses: 0,
    totalEnrollments: 0,
    totalRevenue: 0,
    recentTransactions: [],
    courseStats: [],
    userGrowth: []
  });
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const response = await api.request('/api/admin/analytics');
      setAnalytics(response);
    } catch (error) {
      console.error('Failed to fetch analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
        <p className="mt-4 text-gray-600">Loading analytics...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <h2 className="text-2xl font-bold">Platform Analytics</h2>
      
      {/* Key Metrics */}
      <div className="grid md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                <Users className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <div className="text-2xl font-bold">{analytics.totalUsers}</div>
                <div className="text-gray-600">Total Users</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                <BookOpen className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <div className="text-2xl font-bold">{analytics.totalCourses}</div>
                <div className="text-gray-600">Total Courses</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                <Trophy className="h-6 w-6 text-purple-600" />
              </div>
              <div>
                <div className="text-2xl font-bold">{analytics.totalEnrollments}</div>
                <div className="text-gray-600">Enrollments</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
                <DollarSign className="h-6 w-6 text-yellow-600" />
              </div>
              <div>
                <div className="text-2xl font-bold">${analytics.totalRevenue}</div>
                <div className="text-gray-600">Total Revenue</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {analytics.recentTransactions.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No recent transactions</p>
            ) : (
              analytics.recentTransactions.map((transaction, index) => (
                <div key={index} className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <div className="font-semibold">{transaction.course_title || 'Course Purchase'}</div>
                    <div className="text-sm text-gray-600">{transaction.user_email}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-green-600">${transaction.amount}</div>
                    <div className="text-sm text-gray-500">{new Date(transaction.created_at).toLocaleDateString()}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

// Admin Settings Component
const AdminSettings = () => {
  const [settings, setSettings] = useState({
    platformName: 'EDUZONE',
    allowRegistration: true,
    requireEmailVerification: false,
    defaultCurrency: 'USD',
    platformFee: 10, // Percentage
    maintenanceMode: false
  });
  const [loading, setLoading] = useState(false);

  const handleSaveSettings = async () => {
    setLoading(true);
    try {
      await api.request('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settings)
      });
      alert('Settings saved successfully!');
    } catch (error) {
      alert('Failed to save settings: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSettingChange = (key, value) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  return (
    <div className="space-y-8">
      <h2 className="text-2xl font-bold">Platform Settings</h2>
      
      <Card>
        <CardHeader>
          <CardTitle>General Settings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="platformName">Platform Name</Label>
              <Input
                id="platformName"
                value={settings.platformName}
                onChange={(e) => handleSettingChange('platformName', e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="defaultCurrency">Default Currency</Label>
              <Select 
                value={settings.defaultCurrency}
                onValueChange={(value) => handleSettingChange('defaultCurrency', value)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="EUR">EUR</SelectItem>
                  <SelectItem value="GBP">GBP</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-base">Allow New Registrations</Label>
                <p className="text-sm text-gray-600">Allow new users to register on the platform</p>
              </div>
              <input
                type="checkbox"
                checked={settings.allowRegistration}
                onChange={(e) => handleSettingChange('allowRegistration', e.target.checked)}
                className="h-4 w-4"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label className="text-base">Require Email Verification</Label>
                <p className="text-sm text-gray-600">Users must verify their email before accessing courses</p>
              </div>
              <input
                type="checkbox"
                checked={settings.requireEmailVerification}
                onChange={(e) => handleSettingChange('requireEmailVerification', e.target.checked)}
                className="h-4 w-4"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label className="text-base text-red-600">Maintenance Mode</Label>
                <p className="text-sm text-gray-600">Put the platform in maintenance mode (only admins can access)</p>
              </div>
              <input
                type="checkbox"
                checked={settings.maintenanceMode}
                onChange={(e) => handleSettingChange('maintenanceMode', e.target.checked)}
                className="h-4 w-4"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="platformFee">Platform Fee (%)</Label>
            <Input
              id="platformFee"
              type="number"
              min="0"
              max="50"
              value={settings.platformFee}
              onChange={(e) => handleSettingChange('platformFee', parseFloat(e.target.value) || 0)}
            />
            <p className="text-sm text-gray-600">Percentage fee charged on each course sale</p>
          </div>

          <Button onClick={handleSaveSettings} disabled={loading} className="w-full">
            {loading ? 'Saving...' : 'Save Settings'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

// Course Creation Form Component
const CourseCreationForm = () => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: '',
    price: '',
    level: 'beginner',
    duration_hours: '',
    thumbnail_url: '',
    lessons: []
  });
  const [lessons, setLessons] = useState([
    { title: '', description: '', youtube_url: '', duration_minutes: '', order: 1 }
  ]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const { user } = useAuth();

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleLessonChange = (index, field, value) => {
    const newLessons = [...lessons];
    newLessons[index][field] = value;
    setLessons(newLessons);
  };

  const addLesson = () => {
    setLessons([...lessons, { 
      title: '', 
      description: '', 
      youtube_url: '', 
      duration_minutes: '', 
      order: lessons.length + 1 
    }]);
  };

  const removeLesson = (index) => {
    const newLessons = lessons.filter((_, i) => i !== index);
    // Reorder lessons
    newLessons.forEach((lesson, i) => {
      lesson.order = i + 1;
    });
    setLessons(newLessons);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const courseData = {
        ...formData,
        price: parseFloat(formData.price),
        duration_hours: parseInt(formData.duration_hours),
        lessons: lessons.filter(lesson => lesson.title.trim() !== '').map(lesson => ({
          ...lesson,
          duration_minutes: parseInt(lesson.duration_minutes) || 0
        }))
      };

      await api.createCourse(courseData);
      setSuccess(true);
      
      // Reset form
      setFormData({
        title: '',
        description: '',
        category: '',
        price: '',
        level: 'beginner',
        duration_hours: '',
        thumbnail_url: '',
        lessons: []
      });
      setLessons([{ title: '', description: '', youtube_url: '', duration_minutes: '', order: 1 }]);
      
      setTimeout(() => setSuccess(false), 5000);
    } catch (error) {
      alert('Failed to create course: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const categories = [
    'Web Development',
    'Mobile Development',
    'Data Science',
    'Artificial Intelligence',
    'Machine Learning',
    'Digital Marketing',
    'Graphic Design',
    'Business',
    'Photography',
    'Music',
    'Language Learning',
    'Health & Fitness',
    'Cooking',
    'Personal Development'
  ];

  if (success) {
    return (
      <Card className="text-center py-12">
        <CardContent>
          <CheckCircle className="h-16 w-16 text-green-600 mx-auto mb-4" />
          <h3 className="text-2xl font-bold text-gray-900 mb-2">Course Created Successfully!</h3>
          <p className="text-gray-600 mb-6">Your course has been published and is now available for students to enroll.</p>
          <Button onClick={() => setSuccess(false)} className="bg-indigo-600 hover:bg-indigo-700">
            Create Another Course
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <BookOpen className="h-6 w-6 text-indigo-600" />
            <span>Course Information</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="title">Course Title *</Label>
              <Input
                id="title"
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                placeholder="e.g. Complete React Development Course"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">Category *</Label>
              <Select value={formData.category || ""} onValueChange={(value) => setFormData({...formData, category: value})}>
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map(category => (
                    <SelectItem key={category} value={category}>{category}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Course Description *</Label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              placeholder="Describe what students will learn in this course..."
              className="w-full min-h-32 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              required
            />
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <Label htmlFor="price">Price (USD) *</Label>
              <Input
                id="price"
                name="price"
                type="number"
                step="0.01"
                min="0"
                value={formData.price}
                onChange={handleInputChange}
                placeholder="99.99"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="level">Difficulty Level</Label>
              <Select value={formData.level || "beginner"} onValueChange={(value) => setFormData({...formData, level: value})}>
                <SelectTrigger>
                  <SelectValue placeholder="Select level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="beginner">Beginner</SelectItem>
                  <SelectItem value="intermediate">Intermediate</SelectItem>
                  <SelectItem value="advanced">Advanced</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="duration_hours">Duration (Hours) *</Label>
              <Input
                id="duration_hours"
                name="duration_hours"
                type="number"
                min="1"
                value={formData.duration_hours}
                onChange={handleInputChange}
                placeholder="20"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="thumbnail_url">Course Thumbnail URL</Label>
            <Input
              id="thumbnail_url"
              name="thumbnail_url"
              type="url"
              value={formData.thumbnail_url}
              onChange={handleInputChange}
              placeholder="https://example.com/thumbnail.jpg"
            />
            <p className="text-sm text-gray-600">
              Recommended: 1280x720px image. Leave empty to use a default thumbnail.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <PlayCircle className="h-6 w-6 text-indigo-600" />
              <span>Course Lessons</span>
            </div>
            <Button type="button" onClick={addLesson} variant="outline" size="sm">
              Add Lesson
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {lessons.map((lesson, index) => (
            <Card key={index} className="p-4 border-2 border-gray-100">
              <div className="flex items-start justify-between mb-4">
                <h4 className="font-semibold text-gray-900">Lesson {index + 1}</h4>
                {lessons.length > 1 && (
                  <Button
                    type="button"
                    onClick={() => removeLesson(index)}
                    variant="ghost"
                    size="sm"
                    className="text-red-600 hover:text-red-800"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
              
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor={`lesson-title-${index}`}>Lesson Title</Label>
                  <Input
                    id={`lesson-title-${index}`}
                    value={lesson.title}
                    onChange={(e) => handleLessonChange(index, 'title', e.target.value)}
                    placeholder="Introduction to React"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor={`lesson-duration-${index}`}>Duration (Minutes)</Label>
                  <Input
                    id={`lesson-duration-${index}`}
                    type="number"
                    min="1"
                    value={lesson.duration_minutes}
                    onChange={(e) => handleLessonChange(index, 'duration_minutes', e.target.value)}
                    placeholder="15"
                  />
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <Label htmlFor={`lesson-description-${index}`}>Description</Label>
                <Input
                  id={`lesson-description-${index}`}
                  value={lesson.description}
                  onChange={(e) => handleLessonChange(index, 'description', e.target.value)}
                  placeholder="Learn the basics of React components"
                />
              </div>

              <div className="mt-4 space-y-2">
                <Label htmlFor={`lesson-youtube-${index}`}>YouTube URL</Label>
                <Input
                  id={`lesson-youtube-${index}`}
                  type="url"
                  value={lesson.youtube_url}
                  onChange={(e) => handleLessonChange(index, 'youtube_url', e.target.value)}
                  placeholder="https://youtube.com/watch?v=example"
                />
              </div>
            </Card>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end space-x-4">
        <Button type="button" variant="outline" onClick={() => setFormData({
          title: '',
          description: '',
          category: '',
          price: '',
          level: 'beginner',
          duration_hours: '',
          thumbnail_url: '',
          lessons: []
        })}>
          Reset Form
        </Button>
        <Button type="submit" disabled={loading} className="bg-indigo-600 hover:bg-indigo-700">
          {loading ? 'Creating Course...' : 'Create Course'}
        </Button>
      </div>
    </form>
  );
};

// Enrollment Modal
const EnrollmentModal = ({ course, isOpen, onClose }) => {
  const [selectedPackage, setSelectedPackage] = useState('basic');
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();

  const packages = {
    basic: { name: 'Basic Access', price: 29.99, duration: '30 days', features: ['Course access', 'Basic support'] },
    premium: { name: 'Premium Access', price: 79.99, duration: '90 days', features: ['Course access', 'Priority support', 'Certificates'] },
    pro: { name: 'Professional', price: 149.99, duration: '180 days', features: ['Course access', '1-on-1 sessions', 'All certificates'] },
    lifetime: { name: 'Lifetime Access', price: 299.99, duration: 'Forever', features: ['Lifetime access', 'All future updates', 'Premium support'] }
  };

  const handleEnroll = async () => {
    if (!user) {
      alert('Please sign in to enroll');
      return;
    }

    setLoading(true);
    try {
      const response = await api.createCheckout({
        course_id: course.id,
        package_type: selectedPackage
      });
      
      // Redirect to Stripe checkout
      window.location.href = response.checkout_url;
    } catch (error) {
      alert('Enrollment failed: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Choose Your Learning Package</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {Object.entries(packages).map(([key, pkg]) => (
            <Card 
              key={key} 
              className={`cursor-pointer transition-all ${
                selectedPackage === key ? 'ring-2 ring-indigo-600 bg-indigo-50' : 'hover:shadow-md'
              }`}
              onClick={() => setSelectedPackage(key)}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <input
                      type="radio"
                      name="package"
                      value={key}
                      checked={selectedPackage === key}
                      onChange={() => setSelectedPackage(key)}
                      className="text-indigo-600"
                    />
                    <div>
                      <div className="font-semibold">{pkg.name}</div>
                      <div className="text-sm text-gray-600">{pkg.duration}</div>
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-indigo-600">
                    ${pkg.price}
                  </div>
                </div>
                <div className="mt-2 ml-6">
                  <ul className="text-sm text-gray-600 space-y-1">
                    {pkg.features.map((feature, index) => (
                      <li key={index} className="flex items-center space-x-2">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        
        <div className="flex justify-end space-x-4 pt-4">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleEnroll} disabled={loading} className="bg-indigo-600 hover:bg-indigo-700">
            {loading ? 'Processing...' : `Enroll for $${packages[selectedPackage].price}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// Main App Component
function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

function AppContent() {
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [courseDetailModalOpen, setCourseDetailModalOpen] = useState(false);
  const [enrollmentModalOpen, setEnrollmentModalOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [activeTab, setActiveTab] = useState('all-courses');
  const [courses, setCourses] = useState([]);
  const [myCourses, setMyCourses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    category: '',
    level: '',
    search: ''
  });

  const { user } = useAuth();

  // Fetch courses
  const fetchCourses = async () => {
    setLoading(true);
    try {
      const response = await api.getCourses(filters);
      setCourses(response.courses);
    } catch (error) {
      console.error('Failed to fetch courses:', error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch my courses
  const fetchMyCourses = async () => {
    if (!user) return;
    
    try {
      if (user.role === 'instructor') {
        // Fetch instructor's created courses
        const response = await api.getCourses();
        const instructorCourses = response.courses.filter(course => course.instructor_id === user.id);
        setMyCourses(instructorCourses);
      } else {
        // Fetch student's enrolled courses
        const response = await api.getMyCourses();
        setMyCourses(response.courses);
      }
    } catch (error) {
      console.error('Failed to fetch my courses:', error);
    }
  };

  // Effects
  useEffect(() => {
    fetchCourses();
  }, [filters]);

  useEffect(() => {
    if (user) {
      fetchMyCourses();
    }
  }, [user]);

  // Check for payment success/cancel on load
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const sessionId = urlParams.get('session_id');
    
    if (sessionId) {
      // Handle payment success
      const checkPayment = async () => {
        try {
          const response = await api.checkPaymentStatus(sessionId);
          if (response.payment_status === 'paid') {
            alert('Payment successful! You are now enrolled in the course.');
            fetchMyCourses();
          }
        } catch (error) {
          console.error('Payment check failed:', error);
        }
      };
      
      checkPayment();
      
      // Clean up URL
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Event handlers
  const handleCourseSelect = (course) => {
    setSelectedCourse(course);
    setCourseDetailModalOpen(true);
  };

  const handleEnroll = (course) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setSelectedCourse(course);
    setEnrollmentModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header onAuthClick={() => setAuthModalOpen(true)} />
      
      {/* Hero Section - Only show when not authenticated */}
      {!user && <HeroSection onAuthClick={() => setAuthModalOpen(true)} />}

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {user ? (
          // Authenticated User Dashboard
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Welcome back!</h1>
                <p className="text-gray-600">Continue your learning journey</p>
              </div>
              <Avatar className="h-16 w-16">
                <AvatarImage src={`https://ui-avatars.com/api/?name=${encodeURIComponent(user.email)}&size=64`} />
                <AvatarFallback>{user.email.charAt(0).toUpperCase()}</AvatarFallback>
              </Avatar>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className={`grid w-full ${
                user.role === 'admin' ? 'grid-cols-5' : 
                user.role === 'instructor' ? 'grid-cols-5' : 'grid-cols-4'
              }`}>
                <TabsTrigger value="my-courses">
                  {user.role === 'admin' ? 'All Courses' : 'My Courses'}
                </TabsTrigger>
                <TabsTrigger value="all-courses">
                  {user.role === 'admin' ? 'Course Catalog' : 'All Courses'}
                </TabsTrigger>
                <TabsTrigger value="live-classes">
                  <Video className="h-4 w-4 mr-1" />
                  Live Classes
                </TabsTrigger>
                {user.role === 'instructor' && <TabsTrigger value="create-course">Create Course</TabsTrigger>}
                {user.role === 'admin' && (
                  <>
                    <TabsTrigger value="users">Manage Users</TabsTrigger>
                    <TabsTrigger value="analytics">Analytics</TabsTrigger>
                    <TabsTrigger value="settings">Settings</TabsTrigger>
                  </>
                )}
                <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
              </TabsList>

              <TabsContent value="my-courses" className="space-y-6">
                <h2 className="text-2xl font-bold">{user.role === 'instructor' ? 'My Courses' : 'My Learning'}</h2>
                {myCourses.length === 0 ? (
                  <Card className="text-center py-12">
                    <CardContent>
                      <Book className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold text-gray-600 mb-2">
                        {user.role === 'instructor' ? 'No courses created yet' : 'No courses enrolled yet'}
                      </h3>
                      <p className="text-gray-500 mb-6">
                        {user.role === 'instructor' 
                          ? 'Create your first course to start teaching and earning.'
                          : 'Start your learning journey by enrolling in a course.'
                        }
                      </p>
                      <Button onClick={() => setActiveTab(user.role === 'instructor' ? 'create-course' : 'all-courses')}>
                        {user.role === 'instructor' ? 'Create Course' : 'Browse Courses'}
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  <CourseGrid 
                    courses={myCourses} 
                    onCourseSelect={handleCourseSelect}
                    onEnroll={handleEnroll}
                  />
                )}
              </TabsContent>

              <TabsContent value="all-courses" className="space-y-6">
                {/* Filters */}
                <div className="flex flex-wrap gap-4 items-center justify-between">
                  <h2 className="text-2xl font-bold">Discover Courses</h2>
                  
                  <div className="flex flex-wrap gap-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                      <Input
                        placeholder="Search courses..."
                        value={filters.search}
                        onChange={(e) => setFilters({...filters, search: e.target.value})}
                        className="pl-10 w-64"
                      />
                    </div>
                    
                    <Select 
                      value={filters.level} 
                      onValueChange={(value) => setFilters({...filters, level: value})}
                    >
                      <SelectTrigger className="w-40">
                        <SelectValue placeholder="Level" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Levels</SelectItem>
                        <SelectItem value="beginner">Beginner</SelectItem>
                        <SelectItem value="intermediate">Intermediate</SelectItem>
                        <SelectItem value="advanced">Advanced</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {loading ? (
                  <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600">Loading courses...</p>
                  </div>
                ) : (
                  <CourseGrid 
                    courses={courses} 
                    onCourseSelect={handleCourseSelect}
                    onEnroll={handleEnroll}
                  />
                )}
              </TabsContent>

              <TabsContent value="live-classes" className="space-y-6">
                <MeetingsList userRole={user?.role} />
              </TabsContent>

              {user.role === 'instructor' && (
                <TabsContent value="create-course" className="space-y-6">
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center">
                      <BookOpen className="h-6 w-6 text-indigo-600" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900">Create New Course</h2>
                      <p className="text-gray-600">Build and publish your course to start earning</p>
                    </div>
                  </div>
                  <CourseCreationForm />
                </TabsContent>
              )}

              {user.role === 'admin' && (
                <>
                  <TabsContent value="users" className="space-y-6">
                    <AdminUserManagement />
                  </TabsContent>

                  <TabsContent value="analytics" className="space-y-6">
                    <AdminAnalytics />
                  </TabsContent>

                  <TabsContent value="settings" className="space-y-6">
                    <AdminSettings />
                  </TabsContent>
                </>
              )}

              <TabsContent value="dashboard">
                <div className="space-y-6">
                  <h2 className="text-2xl font-bold">Learning Dashboard</h2>
                  
                  <div className="grid md:grid-cols-3 gap-6">
                    <Card>
                      <CardContent className="p-6">
                        <div className="flex items-center space-x-4">
                          <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center">
                            <BookOpen className="h-6 w-6 text-indigo-600" />
                          </div>
                          <div>
                            <div className="text-2xl font-bold">{myCourses.length}</div>
                            <div className="text-gray-600">Enrolled Courses</div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardContent className="p-6">
                        <div className="flex items-center space-x-4">
                          <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                            <Trophy className="h-6 w-6 text-green-600" />
                          </div>
                          <div>
                            <div className="text-2xl font-bold">
                              {myCourses.filter(c => c.enrollment?.progress >= 100).length}
                            </div>
                            <div className="text-gray-600">Completed</div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardContent className="p-6">
                        <div className="flex items-center space-x-4">
                          <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                            <Clock className="h-6 w-6 text-purple-600" />
                          </div>
                          <div>
                            <div className="text-2xl font-bold">
                              {myCourses.reduce((total, course) => total + (course.duration_hours || 0), 0)}h
                            </div>
                            <div className="text-gray-600">Learning Time</div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        ) : (
          // Public Course Catalog
          <div className="space-y-8">
            <div className="text-center space-y-4">
              <h2 className="text-4xl font-bold text-gray-900">Featured Courses</h2>
              <p className="text-xl text-gray-600">Discover amazing courses from expert instructors</p>
            </div>
            
            {loading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
                <p className="mt-4 text-gray-600">Loading courses...</p>
              </div>
            ) : (
              <CourseGrid 
                courses={courses.slice(0, 6)} 
                onCourseSelect={handleCourseSelect}
                onEnroll={handleEnroll}
              />
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
      
      <CourseDetailModal 
        course={selectedCourse}
        isOpen={courseDetailModalOpen}
        onClose={() => setCourseDetailModalOpen(false)}
        onEnroll={handleEnroll}
      />
      
      <EnrollmentModal 
        course={selectedCourse}
        isOpen={enrollmentModalOpen}
        onClose={() => setEnrollmentModalOpen(false)}
      />
    </div>
  );
};

// Meeting Management Components

// Meeting Creation Form
const MeetingCreationForm = ({ courseId, onMeetingCreated }) => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    platform: 'zoom',
    meeting_type: 'scheduled',
    start_time: '',
    duration_minutes: 60,
    timezone: 'UTC',
    meeting_password: '',
    waiting_room: true,
    auto_record: false,
    allow_join_before_host: false
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const meetingData = {
        ...formData,
        course_id: courseId,
        start_time: new Date(formData.start_time).toISOString(),
        duration_minutes: parseInt(formData.duration_minutes)
      };

      await api.createMeeting(meetingData);
      setSuccess(true);
      onMeetingCreated?.();
      
      // Reset form
      setFormData({
        title: '',
        description: '',
        platform: 'zoom',
        meeting_type: 'scheduled',
        start_time: '',
        duration_minutes: 60,
        timezone: 'UTC',
        meeting_password: '',
        waiting_room: true,
        auto_record: false,
        allow_join_before_host: false
      });
      
      setTimeout(() => setSuccess(false), 3000);
    } catch (error) {
      alert('Failed to create meeting: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <Card className="text-center py-12">
        <CardContent>
          <CheckCircle className="h-16 w-16 text-green-600 mx-auto mb-4" />
          <h3 className="text-2xl font-bold text-gray-900 mb-2">Meeting Created Successfully!</h3>
          <p className="text-gray-600 mb-6">Your live class has been scheduled and students will be notified.</p>
          <Button onClick={() => setSuccess(false)} className="bg-indigo-600 hover:bg-indigo-700">
            Create Another Meeting
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Video className="h-6 w-6 text-indigo-600" />
            <span>Schedule Live Class</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="title">Meeting Title *</Label>
              <Input
                id="title"
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                placeholder="e.g. React Fundamentals - Live Session"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="platform">Platform *</Label>
              <Select value={formData.platform} onValueChange={(value) => setFormData({...formData, platform: value})}>
                <SelectTrigger>
                  <SelectValue placeholder="Select platform" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="zoom">Zoom</SelectItem>
                  <SelectItem value="teams">Microsoft Teams</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              placeholder="What will be covered in this live session?"
              className="w-full min-h-24 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <Label htmlFor="start_time">Start Time *</Label>
              <Input
                id="start_time"
                name="start_time"
                type="datetime-local"
                value={formData.start_time}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="duration_minutes">Duration (Minutes) *</Label>
              <Input
                id="duration_minutes"
                name="duration_minutes"
                type="number"
                min="15"
                max="480"
                value={formData.duration_minutes}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="timezone">Timezone</Label>
              <Select value={formData.timezone} onValueChange={(value) => setFormData({...formData, timezone: value})}>
                <SelectTrigger>
                  <SelectValue placeholder="Select timezone" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UTC">UTC</SelectItem>
                  <SelectItem value="America/New_York">Eastern Time</SelectItem>
                  <SelectItem value="America/Chicago">Central Time</SelectItem>
                  <SelectItem value="America/Denver">Mountain Time</SelectItem>
                  <SelectItem value="America/Los_Angeles">Pacific Time</SelectItem>
                  <SelectItem value="Europe/London">London</SelectItem>
                  <SelectItem value="Europe/Paris">Paris</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="meeting_password">Meeting Password (Optional)</Label>
            <Input
              id="meeting_password"
              name="meeting_password"
              type="password"
              value={formData.meeting_password}
              onChange={handleInputChange}
              placeholder="Leave empty for no password"
            />
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-base">Enable Waiting Room</Label>
                <p className="text-sm text-gray-600">Students wait for host approval before joining</p>
              </div>
              <input
                type="checkbox"
                name="waiting_room"
                checked={formData.waiting_room}
                onChange={handleInputChange}
                className="h-4 w-4"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label className="text-base">Auto Record Session</Label>
                <p className="text-sm text-gray-600">Automatically record the meeting for later viewing</p>
              </div>
              <input
                type="checkbox"
                name="auto_record"
                checked={formData.auto_record}
                onChange={handleInputChange}
                className="h-4 w-4"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label className="text-base">Allow Join Before Host</Label>
                <p className="text-sm text-gray-600">Students can join before the instructor arrives</p>
              </div>
              <input
                type="checkbox"
                name="allow_join_before_host"
                checked={formData.allow_join_before_host}
                onChange={handleInputChange}
                className="h-4 w-4"
              />
            </div>
          </div>
        </CardContent>
        <CardFooter>
          <Button type="submit" disabled={loading} className="w-full bg-indigo-600 hover:bg-indigo-700">
            {loading ? 'Creating Meeting...' : 'Schedule Live Class'}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
};

// Meeting List Component
const MeetingsList = ({ courseId, userRole }) => {
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    fetchMeetings();
  }, [courseId]);

  const fetchMeetings = async () => {
    setLoading(true);
    try {
      const response = courseId ? await api.getCourseMeetings(courseId) : await api.getMeetings();
      setMeetings(response.meetings || []);
    } catch (error) {
      console.error('Failed to fetch meetings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinMeeting = async (meetingId) => {
    try {
      const result = await api.joinMeeting(meetingId);
      // Open meeting URL in new tab
      window.open(result.meeting_url, '_blank');
    } catch (error) {
      alert('Failed to join meeting: ' + error.message);
    }
  };

  const handleDeleteMeeting = async (meetingId) => {
    if (!confirm('Are you sure you want to delete this meeting?')) return;
    
    try {
      await api.deleteMeeting(meetingId);
      fetchMeetings();
    } catch (error) {
      alert('Failed to delete meeting: ' + error.message);
    }
  };

  const formatDateTime = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  const getMeetingStatus = (meeting) => {
    const now = new Date();
    const startTime = new Date(meeting.start_time);
    const endTime = new Date(startTime.getTime() + meeting.duration_minutes * 60000);

    if (now < startTime) return { status: 'upcoming', color: 'bg-blue-100 text-blue-800' };
    if (now > endTime) return { status: 'completed', color: 'bg-gray-100 text-gray-800' };
    return { status: 'live', color: 'bg-green-100 text-green-800' };
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
        <p className="mt-4 text-gray-600">Loading meetings...</p>
      </div>
    );
  }

  if (meetings.length === 0) {
    return (
      <div className="text-center py-12">
        <Calendar className="h-16 w-16 text-gray-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-600">No meetings scheduled</h3>
        <p className="text-gray-500">
          {userRole === 'instructor' ? 'Create your first live class to engage with students.' : 'Check back later for upcoming live sessions.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {meetings.map((meeting) => {
        const statusInfo = getMeetingStatus(meeting);
        return (
          <Card key={meeting.id} className="hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <h3 className="text-lg font-semibold text-gray-900">{meeting.title}</h3>
                    <Badge className={statusInfo.color}>
                      {statusInfo.status}
                    </Badge>
                    <Badge variant="outline">
                      {meeting.platform}
                    </Badge>
                  </div>
                  
                  {meeting.description && (
                    <p className="text-gray-600 mb-3">{meeting.description}</p>
                  )}
                  
                  <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
                    <div className="flex items-center space-x-1">
                      <Calendar className="h-4 w-4" />
                      <span>{formatDateTime(meeting.start_time)}</span>
                    </div>
                    <div className="flex items-center space-x-1">
                      <Clock className="h-4 w-4" />
                      <span>{meeting.duration_minutes} minutes</span>
                    </div>
                    {meeting.course_title && (
                      <div className="flex items-center space-x-1">
                        <BookOpen className="h-4 w-4" />
                        <span>{meeting.course_title}</span>
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="flex items-center space-x-2 ml-4">
                  {statusInfo.status !== 'completed' && (
                    <Button
                      onClick={() => handleJoinMeeting(meeting.id)}
                      className="bg-green-600 hover:bg-green-700"
                      size="sm"
                    >
                      <ExternalLink className="h-4 w-4 mr-1" />
                      Join
                    </Button>
                  )}
                  
                  {(userRole === 'instructor' || userRole === 'admin') && (
                    <Button
                      onClick={() => handleDeleteMeeting(meeting.id)}
                      variant="outline"
                      size="sm"
                      className="text-red-600 hover:text-red-800"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

// Live Classes Component for Course Integration
const LiveClassesTab = ({ courseId }) => {
  const [activeSubTab, setActiveSubTab] = useState('upcoming');
  const { user } = useAuth();

  const handleMeetingCreated = () => {
    // Refresh the meetings list
    setActiveSubTab('upcoming');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Live Classes</h2>
          <p className="text-gray-600">Interactive sessions with your instructor</p>
        </div>
        
        {user?.role === 'instructor' && (
          <Button
            onClick={() => setActiveSubTab('create')}
            className="bg-indigo-600 hover:bg-indigo-700"
          >
            <CalendarPlus className="h-4 w-4 mr-2" />
            Schedule Class
          </Button>
        )}
      </div>

      <Tabs value={activeSubTab} onValueChange={setActiveSubTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="past">Past Sessions</TabsTrigger>
          {user?.role === 'instructor' && <TabsTrigger value="create">Schedule Class</TabsTrigger>}
        </TabsList>

        <TabsContent value="upcoming" className="space-y-4">
          <MeetingsList courseId={courseId} userRole={user?.role} />
        </TabsContent>

        <TabsContent value="past" className="space-y-4">
          <MeetingsList courseId={courseId} userRole={user?.role} />
        </TabsContent>

        {user?.role === 'instructor' && (
          <TabsContent value="create" className="space-y-4">
            <MeetingCreationForm courseId={courseId} onMeetingCreated={handleMeetingCreated} />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
};

export default App;