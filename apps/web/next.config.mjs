const api=process.env.API_ORIGIN||'http://127.0.0.1:4100';
export default {devIndicators:false,async rewrites(){return [{source:'/api/:path*',destination:api+'/api/:path*'},{source:'/socket.io/:path*',destination:api+'/socket.io/:path*'}]}};

