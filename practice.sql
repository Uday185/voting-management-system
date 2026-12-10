create database studentudaykiran;
use studentudaykiran;
create table studentud(studentid int primary key,name varchar(100),deptid int);
insert into studentud values(1,"rahul",101),
(2,"amit",102),(3,"kiran",103),(4,"ravi",104);
select*from studentud;

create table department(deptid int ,departmentname varchar(100));
insert into department values(101,"MCA"),(102,"MBA"),(103,"BCA"),(105,"BBA");
select*from department;

select studentud.name,department.departmentname from studentud left join 
department on studentud.deptid=department.deptid;
select studentud.name,department.departmentname from studentud inner join 
department on studentud.deptid=department.deptid;
select studentud.name,department.departmentname from studentud right join 
department on studentud.deptid=department.deptid;